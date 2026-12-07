"""
main.py
-------
FastAPI service đứng ở tầng "Matching service" / "AI model API" trong sơ đồ kiến trúc.
CHỈ Backend chính (Node.js) gọi vào đây qua HTTP nội bộ, kèm header X-Internal-Key;
trình duyệt không gọi trực tiếp (bản cũ mở CORS * và không xác thực, ai cũng có thể
upload CV dưới user_id bất kỳ và đọc danh sách ứng viên).

Chạy: uvicorn main:app --host 127.0.0.1 --port 8001
"""

from __future__ import annotations

import config  # noqa: F401  (nạp .env trước khi đọc biến môi trường)

import os
import secrets
import uuid
from contextlib import asynccontextmanager

import asyncpg
from fastapi import APIRouter, Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from cv_ingestion_service import MAX_FILE_SIZE_BYTES, ingest_cv
from db import create_pool
from embedding_service import EMBEDDING_DIM, embed_text, extract_skills, get_model
from matching_service import find_matching_candidates, find_matching_jobs

INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if len(INTERNAL_API_KEY) < 16:
        raise RuntimeError(
            "Thiếu biến môi trường INTERNAL_API_KEY (>= 16 ký tự). "
            "Đặt cùng giá trị cho matching_service và backend/.env"
        )
    app.state.pool = await create_pool(min_size=1, max_size=10)
    if os.getenv("PRELOAD_MODEL", "1") == "1":
        # Nạp model ngay khi khởi động để request đầu tiên không bị chậm
        await run_in_threadpool(get_model)
    yield
    await app.state.pool.close()


app = FastAPI(title="TalentMatch AI — Matching Service", lifespan=lifespan)


def require_internal_key(x_internal_key: str = Header(default="")) -> None:
    if not secrets.compare_digest(x_internal_key.encode(), INTERNAL_API_KEY.encode()):
        raise HTTPException(status_code=401, detail="Thiếu hoặc sai X-Internal-Key")


def get_pool(request: Request) -> asyncpg.Pool:
    return request.app.state.pool


internal = APIRouter(dependencies=[Depends(require_internal_key)])


class TextIn(BaseModel):
    text: str = Field(min_length=1, max_length=100_000)


@internal.post("/embeddings/text")
async def create_embedding(body: TextIn):
    """Sinh embedding cho 1 đoạn văn bản (dùng khi cần debug/thực nghiệm)."""
    try:
        vector = await run_in_threadpool(embed_text, body.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {"embedding": vector, "dimension": len(vector)}


@internal.post("/cv/upload")
async def upload_cv(
    user_id: uuid.UUID = Form(...),
    file: UploadFile = File(...),
    pool: asyncpg.Pool = Depends(get_pool),
):
    """UC-02: Backend chính forward file lên đây SAU KHI đã xác thực user (user_id lấy từ JWT)."""
    file_bytes = await file.read(MAX_FILE_SIZE_BYTES + 1)
    try:
        return await ingest_cv(pool, str(user_id), file_bytes, file.filename or "")
    except ValueError as exc:
        # Lỗi định dạng/file rỗng/không đọc được text -> 422, đúng luồng rẽ nhánh 3a
        raise HTTPException(status_code=422, detail=str(exc))
    except asyncpg.ForeignKeyViolationError:
        raise HTTPException(status_code=404, detail="Người dùng không tồn tại")


@internal.get("/match/jobs-for-cv/{cv_id}")
async def match_jobs_for_cv(
    cv_id: uuid.UUID,
    threshold: float = Query(0.6, ge=0.0, le=1.0, description="Ngưỡng match tối thiểu, cấu hình ở UC-11"),
    location: str | None = Query(None, max_length=100),
    industry: str | None = Query(None, max_length=40, description="Mã ngành nghề, VD: it, marketing, finance"),
    limit: int = Query(10, ge=1, le=50),
    pool: asyncpg.Pool = Depends(get_pool),
):
    """UC-03: ứng viên tìm JD phù hợp."""
    try:
        results = await find_matching_jobs(
            pool, cv_id, threshold=threshold, location_filter=location or None,
            industry_filter=industry or None, limit=limit,
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return {"threshold": threshold, "results": [r.as_dict() for r in results]}


@internal.get("/match/candidates-for-job/{job_posting_id}")
async def match_candidates_for_job(
    job_posting_id: uuid.UUID,
    threshold: float = Query(0.6, ge=0.0, le=1.0),
    limit: int = Query(20, ge=1, le=100),
    pool: asyncpg.Pool = Depends(get_pool),
):
    """UC-07: nhà tuyển dụng tìm ứng viên phù hợp."""
    try:
        results = await find_matching_candidates(pool, job_posting_id, threshold=threshold, limit=limit)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return {"threshold": threshold, "results": results}


@internal.post("/jobs/{job_posting_id}/index")
async def index_job(job_posting_id: uuid.UUID, pool: asyncpg.Pool = Depends(get_pool)):
    """UC-05/06: sinh (lại) embedding cho JD sau khi tạo/sửa. Embed cả tiêu đề + mô tả."""
    async with pool.acquire() as conn:
        job = await conn.fetchrow("SELECT title, description FROM job_postings WHERE id = $1", job_posting_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Tin tuyển dụng không tồn tại")
    vector = await run_in_threadpool(embed_text, f"{job['title']}\n{job['description']}")
    async with pool.acquire() as conn:
        await conn.execute("UPDATE job_postings SET embedding = $1 WHERE id = $2", vector, job_posting_id)
    return {"job_posting_id": str(job_posting_id), "dimension": len(vector)}


@internal.post("/skills/extract")
async def extract_skills_from_text(body: TextIn, pool: asyncpg.Pool = Depends(get_pool)):
    """Gợi ý kỹ năng từ mô tả công việc (form đăng tin của nhà tuyển dụng)."""
    async with pool.acquire() as conn:
        catalog = await conn.fetch("SELECT name, display_name FROM skills")
    display = {r["name"]: r["display_name"] for r in catalog}
    found = extract_skills(body.text, list(display))
    return {"skills": [{"name": name, "display_name": display[name]} for name in found]}


app.include_router(internal)


@app.get("/health")
async def health():
    return {"status": "ok", "embedding_dim": EMBEDDING_DIM}
