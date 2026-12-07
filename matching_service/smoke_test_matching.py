"""
smoke_test_matching.py
----------------------
Chạy sau seed_data.py để kiểm tra nhanh engine matching hoạt động đúng chưa.
In ra kết quả có thể chụp màn hình cho vào báo cáo (chương thực nghiệm).
(Unit test tự động nằm trong thư mục tests/, chạy bằng: pytest)

Chạy: python smoke_test_matching.py
"""

import asyncio

import config  # noqa: F401  (nạp .env)
from db import create_pool
from matching_service import find_matching_candidates, find_matching_jobs


async def main():
    pool = await create_pool()
    try:
        async with pool.acquire() as conn:
            cv_row = await conn.fetchrow("SELECT id, raw_text FROM cvs ORDER BY uploaded_at DESC LIMIT 1")
            job_row = await conn.fetchrow(
                "SELECT id, title FROM job_postings WHERE status = 'open' ORDER BY created_at LIMIT 1"
            )

        if cv_row is None:
            print("Chưa có CV nào trong DB — chạy seed_data.py trước.")
            return

        print(f"UC-03 — JD phù hợp cho CV: {cv_row['raw_text'][:80]!r}...\n")
        results = await find_matching_jobs(pool, cv_row["id"], threshold=0.3)
        if not results:
            print("Không tìm thấy JD nào đạt threshold. Thử hạ threshold xuống thấp hơn để debug.")
        for r in results:
            d = r.as_dict()
            print(f"- {d['title']} | match: {d['match_percent']}% "
                  f"(semantic={d['semantic_score']}, skill={d['skill_match_score']})")
            print(f"  Khớp: {d['matched_skills']}")
            print(f"  Thiếu: {d['missing_skills']}\n")

        if job_row is not None:
            print(f"UC-07 — Ứng viên phù hợp cho JD: {job_row['title']}\n")
            for c in await find_matching_candidates(pool, job_row["id"], threshold=0.3):
                print(f"- CV {c['cv_id']} | match: {c['match_percent']}% | khớp: {c['matched_skills']}")
    finally:
        await pool.close()


if __name__ == "__main__":
    asyncio.run(main())
