"""
import_kaggle_resumes.py
------------------------
Nạp CV THẬT từ Kaggle vào hệ thống làm kho hồ sơ ứng viên (dùng cho UC-07 "AI gợi ý ứng viên",
thống kê, thực nghiệm). Mỗi CV đi qua ĐÚNG pipeline UC-02 như CV người dùng tải lên:
trích xuất kỹ năng -> embedding -> chấm điểm 5 tiêu chí -> lưu DB.

- Mỗi CV được gắn với 1 tài khoản ứng viên ẩn danh: kaggle.cv0001@dataset.invalid,
  tên hiển thị "Ứng viên Kaggle #001" (không dùng tên thật trong CV), không đăng nhập được.
- Chạy lại nhiều lần không bị nhân đôi; CV đã nạp sẽ bỏ qua.

Cách dùng (trong thư mục matching_service, sau khi đã chạy seed_data.py):
  python import_kaggle_resumes.py ../data/kaggle/Resume_small.csv
  python import_kaggle_resumes.py ../data/kaggle/Resume.csv --limit 500   # bộ đầy đủ
  python import_kaggle_resumes.py --delete                               # xoá toàn bộ CV Kaggle đã nạp
"""
from __future__ import annotations

import argparse
import asyncio
import secrets
import statistics
from collections import Counter

import config  # noqa: F401  (nạp .env)

EMAIL_PATTERN = "kaggle.cv%@dataset.invalid"


def kaggle_email(index: int) -> str:
    return f"kaggle.cv{index:04d}@dataset.invalid"


async def delete_imported(pool) -> None:
    async with pool.acquire() as conn:
        n = await conn.fetchval(
            "WITH d AS (DELETE FROM users WHERE email LIKE $1 RETURNING 1) SELECT COUNT(*) FROM d", EMAIL_PATTERN
        )
    print(f"Đã xoá {n} tài khoản/CV nạp từ Kaggle.")


async def import_resumes(pool, path: str, limit: int | None) -> None:
    import bcrypt

    from cv_ingestion_service import ingest_text
    from kaggle_dataset import load_resumes
    from seed_data import SAMPLE_SKILLS, _check_schema

    resumes = load_resumes(path)[:limit] if limit else load_resumes(path)
    print(f"Đọc được {len(resumes)} CV từ {path}")

    async with pool.acquire() as conn:
        if not await _check_schema(conn):
            raise SystemExit(1)
        # Danh mục kỹ năng phải là bản mới nhất thì mới trích xuất được các kỹ năng vừa bổ sung
        await conn.executemany(
            """
            INSERT INTO skills (name, display_name, category) VALUES ($1, $2, $3)
            ON CONFLICT (name) DO UPDATE SET display_name = EXCLUDED.display_name, category = EXCLUDED.category
            """,
            SAMPLE_SKILLS,
        )
        industry_names = dict(await conn.fetch("SELECT code, name FROM industries"))

    # Tài khoản ẩn danh không dùng để đăng nhập: mật khẩu ngẫu nhiên không ai biết
    unusable_hash = bcrypt.hashpw(secrets.token_urlsafe(32).encode(), bcrypt.gensalt(10)).decode()

    imported, skipped = [], 0
    for r in resumes:
        email = kaggle_email(r.index)
        async with pool.acquire() as conn:
            async with conn.transaction():
                user_id = await conn.fetchval("SELECT id FROM users WHERE email = $1", email)
                if user_id is None:
                    user_id = await conn.fetchval(
                        "INSERT INTO users (email, password_hash, role, email_verified) "
                        "VALUES ($1, $2, 'candidate', true) RETURNING id",
                        email, unusable_hash,
                    )
                    await conn.execute(
                        "INSERT INTO candidate_profiles (user_id, full_name, headline) VALUES ($1, $2, $3)",
                        user_id, f"Ứng viên Kaggle #{r.index:03d}",
                        f"{industry_names.get(r.industry, r.industry)} · nhãn Kaggle: {r.category}",
                    )
            has_cv = await conn.fetchval("SELECT EXISTS (SELECT 1 FROM cvs WHERE user_id = $1)", user_id)
        if has_cv:
            skipped += 1
            continue

        result = await ingest_text(pool, str(user_id), r.text, f"kaggle_{r.category.lower()}_{r.index:04d}.txt")
        imported.append((r, result))
        print(f"   + #{r.index:04d} [{r.category} -> {r.industry}] {result['total_score']}/100, "
              f"{len(result['detected_skills'])} kỹ năng")

    print(f"\nĐã nạp {len(imported)} CV mới, bỏ qua {skipped} CV đã có.")
    if imported:
        scores = [res["total_score"] for _, res in imported]
        skills = [len(res["detected_skills"]) for _, res in imported]
        print(f"Điểm CV trung bình {statistics.mean(scores):.1f}/100, "
              f"trung bình {statistics.mean(skills):.2f} kỹ năng/CV")
        by_industry = Counter(r.industry for r, _ in imported)
        print("Theo ngành:", ", ".join(f"{industry_names.get(k, k)}: {v}" for k, v in by_industry.most_common()))


async def main() -> None:
    from db import create_pool

    parser = argparse.ArgumentParser(description="Nạp CV thật từ Kaggle vào hệ thống")
    parser.add_argument("csv", nargs="?", help="đường dẫn file CSV tải từ Kaggle")
    parser.add_argument("--limit", type=int, help="chỉ nạp N CV đầu tiên")
    parser.add_argument("--delete", action="store_true", help="xoá toàn bộ CV Kaggle đã nạp")
    args = parser.parse_args()
    if not args.delete and not args.csv:
        parser.error("cần đường dẫn file CSV (hoặc --delete)")

    pool = await create_pool()
    try:
        if args.delete:
            await delete_imported(pool)
        else:
            await import_resumes(pool, args.csv, args.limit)
    finally:
        await pool.close()


if __name__ == "__main__":
    asyncio.run(main())
