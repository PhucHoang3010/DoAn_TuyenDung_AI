"""
cv_ingestion_service.py
------------------------
Lõi UC-02: Upload CV -> AI phân tích, chấm điểm.

Luồng theo activity diagram:
1. Kiểm tra file, trích xuất text (PDF/DOCX; PDF scan ảnh -> báo cần OCR)
2. Trích xuất kỹ năng, map về bảng skills dùng chung
3. Sinh embedding (chia đoạn, xem embedding_service.embed_text)
4. Chấm điểm theo 5 tiêu chí (cv_scoring.score_cv), sinh gợi ý cải thiện
5. Lưu tất cả vào DB trong 1 transaction, trả kết quả cho ứng viên

Các bước nặng CPU (đọc PDF, embedding) và gọi LLM chạy trong threadpool để không
chặn event loop của FastAPI; không giữ kết nối DB trong lúc chờ các bước đó.
"""

from __future__ import annotations

import io
import json

import asyncpg
from starlette.concurrency import run_in_threadpool

from cv_scoring import score_cv
from embedding_service import embed_text, extract_skills

MAX_FILE_SIZE_MB = 5
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
MIN_TEXT_CHARS = 50


# ------------------------------------------------------------------
# Bước 1: kiểm tra file & trích xuất text
# ------------------------------------------------------------------

def validate_file(file_bytes: bytes, filename: str) -> None:
    if not file_bytes:
        raise ValueError("File rỗng")
    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        size_mb = len(file_bytes) / (1024 * 1024)
        raise ValueError(f"File {size_mb:.1f}MB vượt quá giới hạn {MAX_FILE_SIZE_MB}MB")
    name = (filename or "").lower()
    if not name.endswith((".pdf", ".docx")):
        raise ValueError("Chỉ chấp nhận file .pdf hoặc .docx")
    # Kiểm tra chữ ký file, tránh file đổi đuôi (VD: .doc/.jpg đổi tên thành .pdf)
    if name.endswith(".pdf") and not file_bytes[:1024].lstrip().startswith(b"%PDF"):
        raise ValueError("File không phải PDF hợp lệ (có thể đã bị đổi đuôi)")
    if name.endswith(".docx") and not file_bytes.startswith(b"PK"):
        raise ValueError("File không phải DOCX hợp lệ (file .doc cũ cần lưu lại dưới dạng .docx)")


def _extract_pdf(file_bytes: bytes) -> str:
    import pdfplumber

    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            text = "\n".join((page.extract_text() or "") for page in pdf.pages).strip()
    except Exception as exc:  # pdfminer ném nhiều loại lỗi khác nhau cho file hỏng/có mật khẩu
        raise ValueError("Không đọc được file PDF (file hỏng hoặc có mật khẩu)") from exc
    if not text:
        # 3a trong đặc tả: file scan ảnh, không có text layer -> cần OCR.
        # Gợi ý triển khai: pytesseract.image_to_string(page.to_image(resolution=300).original, lang="vie")
        raise ValueError(
            "Không trích xuất được chữ từ PDF (có thể là file scan ảnh). "
            "Hãy xuất CV ra PDF dạng văn bản hoặc dùng file DOCX."
        )
    return text


def _extract_docx(file_bytes: bytes) -> str:
    import docx

    try:
        document = docx.Document(io.BytesIO(file_bytes))
    except Exception as exc:  # BadZipFile, PackageNotFoundError, KeyError... cho file không hợp lệ
        raise ValueError("Không đọc được file DOCX (file hỏng hoặc sai định dạng)") from exc

    parts = [p.text for p in document.paragraphs if p.text.strip()]
    # Nhiều mẫu CV tiếng Việt đặt nội dung trong BẢNG — bản cũ bỏ qua hoàn toàn phần này.
    for table in document.tables:
        for row in table.rows:
            seen = set()
            cells = []
            for cell in row.cells:
                # ô gộp (merged cell) xuất hiện lặp lại nhiều lần trong row.cells
                if id(cell._tc) in seen:
                    continue
                seen.add(id(cell._tc))
                if cell.text.strip():
                    cells.append(cell.text.strip())
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts).strip()


def extract_text(file_bytes: bytes, filename: str) -> str:
    ext = (filename or "").lower().rsplit(".", 1)[-1]
    if ext == "pdf":
        text = _extract_pdf(file_bytes)
    elif ext == "docx":
        text = _extract_docx(file_bytes)
    else:
        raise ValueError(f"Định dạng .{ext} không được hỗ trợ — chỉ nhận PDF hoặc DOCX")
    if len(text) < MIN_TEXT_CHARS:
        raise ValueError("CV có quá ít nội dung văn bản để phân tích")
    return text


# ------------------------------------------------------------------
# Toàn bộ pipeline UC-02
# ------------------------------------------------------------------

async def ingest_cv(
    pool: asyncpg.Pool,
    user_id: str,
    file_bytes: bytes,
    filename: str,
) -> dict:
    validate_file(file_bytes, filename)
    text = await run_in_threadpool(extract_text, file_bytes, filename)
    return await ingest_text(pool, user_id, text, filename)


async def ingest_text(pool: asyncpg.Pool, user_id: str, text: str, filename: str) -> dict:
    """Bước 2-5 của UC-02 cho văn bản CV đã có sẵn (dùng chung cho upload và nạp dataset Kaggle)."""
    async with pool.acquire() as conn:
        catalog = await conn.fetch("SELECT id, name, display_name, category FROM skills")
    skill_ids = {r["name"]: r["id"] for r in catalog}
    skill_categories = {r["name"]: r["category"] for r in catalog if r["category"]}
    display_names = {r["name"]: r["display_name"] for r in catalog}

    detected = extract_skills(text, list(skill_ids))
    vector = await run_in_threadpool(embed_text, text)
    scoring = await run_in_threadpool(score_cv, text, detected, skill_categories, len(catalog), display_names)

    async with pool.acquire() as conn:
        async with conn.transaction():
            row = await conn.fetchrow(
                """
                INSERT INTO cvs (user_id, file_name, raw_text, embedding, total_score,
                                 criteria, suggestions, strengths, model_version)
                VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9)
                RETURNING id, uploaded_at
                """,
                user_id, filename, text, vector, scoring.total_score,
                json.dumps(scoring.criteria), json.dumps(scoring.suggestions, ensure_ascii=False),
                json.dumps(scoring.strengths, ensure_ascii=False), scoring.model_version,
            )
            if detected:
                await conn.executemany(
                    "INSERT INTO cv_skills (cv_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
                    [(row["id"], skill_ids[name]) for name in detected],
                )

    return {
        "cv_id": str(row["id"]),
        "file_name": filename,
        "uploaded_at": row["uploaded_at"].isoformat(),
        "total_score": scoring.total_score,
        "criteria": scoring.criteria,
        "observations": scoring.observations,
        "suggestions": scoring.suggestions,
        "strengths": scoring.strengths,
        "detected_skills": detected,
        "model_version": scoring.model_version,
    }
