"""
evaluate_kaggle.py
------------------
Thực nghiệm UC-03 trên CV THẬT (Kaggle): với mỗi CV, hệ thống xếp hạng các tin đang tuyển;
coi là "đúng" nếu tin được xếp đầu thuộc cùng ngành với nhãn Kaggle của CV.

So sánh 4 cách xếp hạng:
  - Ngẫu nhiên (mốc so sánh, tính chính xác bằng xác suất)
  - Chỉ kỹ năng      : tỉ lệ kỹ năng của tin có trong CV
  - Chỉ ngữ nghĩa    : cosine giữa embedding CV và tin
  - Hệ thống (70/30) : 0.7 x ngữ nghĩa + 0.3 x kỹ năng (công thức đang dùng)

Chỉ số: Hit@1, Hit@3 = tỉ lệ CV có ít nhất 1 tin đúng ngành trong top 1 / top 3.
Khi nhiều tin bằng điểm nhau, tính kỳ vọng như thể xếp ngẫu nhiên trong nhóm bằng điểm
(không để thứ tự lưu trong DB làm lợi/hại kết quả).

Yêu cầu: đã chạy seed_data.py và import_kaggle_resumes.py VỚI MODEL THẬT
(embedding được tạo lúc nạp; nạp bằng model khác thì kết quả ngữ nghĩa vô nghĩa).
CV có nhãn ánh xạ sang "Ngành khác" bị loại vì không có tin nào thuộc ngành đó.

Chạy: python evaluate_kaggle.py ../data/kaggle/Resume_small.csv [--skill-only] [--alpha 0.7] [--details ketqua.csv]
Thử trọng số khác cho chương thực nghiệm: --alpha 0.5 / 0.7 / 0.9 (trọng số phần ngữ nghĩa).
"""
from __future__ import annotations

import argparse
import asyncio
import csv
from collections import defaultdict
from math import comb

import numpy as np

import config  # noqa: F401  (nạp .env)
from kaggle_dataset import load_resumes
from matching_service import ALPHA_SEMANTIC, _clamp01, compute_skill_match


def expected_hit_at_k(scores: list[float], correct: list[bool], k: int) -> float:
    """P(có ít nhất 1 mục đúng trong top-k) khi các mục bằng điểm được xếp ngẫu nhiên."""
    groups: dict[float, list[bool]] = defaultdict(list)
    for s, c in zip(scores, correct):
        groups[round(s, 9)].append(c)
    filled = 0
    for score in sorted(groups, reverse=True):
        group = groups[score]
        n, c = len(group), sum(group)
        slots = min(k - filled, n)
        if slots == n:
            if c:
                return 1.0
            filled += n
        else:
            return 1.0 - comb(n - c, slots) / comb(n, slots)
        if filled >= k:
            break
    return 0.0


async def main() -> None:
    from db import create_pool
    from embedding_service import MODEL_NAME

    parser = argparse.ArgumentParser(description="Đánh giá gợi ý việc làm trên CV thật từ Kaggle")
    parser.add_argument("csv", help="file CSV Kaggle đã dùng khi nạp (để lấy nhãn nghề)")
    parser.add_argument("--skill-only", action="store_true", help="bỏ phần ngữ nghĩa (khi chưa có model thật)")
    parser.add_argument("--alpha", type=float, default=ALPHA_SEMANTIC,
                        help=f"trọng số phần ngữ nghĩa, phần kỹ năng = 1 - alpha (mặc định {ALPHA_SEMANTIC})")
    parser.add_argument("--details", help="ghi kết quả từng CV ra file CSV")
    args = parser.parse_args()
    if not 0.0 <= args.alpha <= 1.0:
        parser.error("--alpha phải trong khoảng 0 - 1")
    system = f"Hệ thống ({round(args.alpha * 100)}/{round((1 - args.alpha) * 100)})"

    labels = {f"kaggle.cv{r.index:04d}@dataset.invalid": r for r in load_resumes(args.csv)}

    pool = await create_pool()
    try:
        async with pool.acquire() as conn:
            cvs = await conn.fetch(
                """
                SELECT u.email, c.embedding,
                       COALESCE(ARRAY(SELECT s.name FROM cv_skills cs JOIN skills s ON s.id = cs.skill_id
                                      WHERE cs.cv_id = c.id), '{}') AS skills
                FROM cvs c JOIN users u ON u.id = c.user_id
                WHERE u.email LIKE 'kaggle.cv%@dataset.invalid'
                """
            )
            jobs = await conn.fetch(
                "SELECT id, title, industry_code, embedding FROM job_postings "
                "WHERE status = 'open' AND embedding IS NOT NULL"
            )
            jd_skill_rows = await conn.fetch(
                "SELECT js.job_posting_id, s.name, js.is_required FROM jd_skills js JOIN skills s ON s.id = js.skill_id"
            )
    finally:
        await pool.close()

    if not cvs:
        raise SystemExit("Chưa có CV Kaggle trong DB — chạy import_kaggle_resumes.py trước.")
    jd_skills: dict = defaultdict(lambda: ([], []))
    for r in jd_skill_rows:
        jd_skills[r["job_posting_id"]][0 if r["is_required"] else 1].append(r["name"])
    job_industries = {j["industry_code"] for j in jobs}
    job_vectors = np.array([np.asarray(j["embedding"], dtype=float) for j in jobs])

    methods = ["Ngẫu nhiên", "Chỉ kỹ năng"] + ([] if args.skill_only else ["Chỉ ngữ nghĩa", system])
    hits = {m: {1: [], 3: []} for m in methods}
    per_industry: dict = defaultdict(lambda: defaultdict(list))
    details = []
    excluded = 0

    for cv in cvs:
        label = labels.get(cv["email"])
        if label is None or label.industry not in job_industries:
            excluded += 1
            continue
        correct = [j["industry_code"] == label.industry for j in jobs]
        skill = [compute_skill_match(cv["skills"], *jd_skills[j["id"]])[0] for j in jobs]
        ranked = {"Ngẫu nhiên": [0.0] * len(jobs), "Chỉ kỹ năng": skill}
        if not args.skill_only:
            semantic = [_clamp01(x) for x in job_vectors @ np.asarray(cv["embedding"], dtype=float)]
            ranked["Chỉ ngữ nghĩa"] = semantic
            ranked[system] = [args.alpha * s + (1 - args.alpha) * k for s, k in zip(semantic, skill)]
        row = {"email": cv["email"], "kaggle_category": label.category, "industry": label.industry}
        for m in methods:
            for k in (1, 3):
                h = expected_hit_at_k(ranked[m], correct, k)
                hits[m][k].append(h)
                row[f"{m} hit@{k}"] = round(h, 3)
            per_industry[label.industry][m].append(row[f"{m} hit@1"])
        if not args.skill_only:
            best = int(np.argmax(ranked[system]))
            row["tin xếp đầu (hệ thống)"] = f"{jobs[best]['title']} [{jobs[best]['industry_code']}]"
        details.append(row)

    n = len(details)
    print(f"Model embedding (lúc chạy script): {MODEL_NAME}")
    print(f"CV đánh giá: {n} (loại {excluded} CV nhãn 'Ngành khác'/không có tin cùng ngành); "
          f"tin đang tuyển: {len(jobs)} thuộc {len(job_industries)} ngành\n")
    print(f"| Cách xếp hạng | Hit@1 | Hit@3 |\n|---|---|---|")
    for m in methods:
        print(f"| {m} | {np.mean(hits[m][1]):.1%} | {np.mean(hits[m][3]):.1%} |")
    print("\nHit@1 theo ngành (số CV):")
    for industry, by_method in sorted(per_industry.items()):
        cells = ", ".join(f"{m}: {np.mean(v):.0%}" for m, v in by_method.items())
        print(f"  {industry} ({len(next(iter(by_method.values())))}): {cells}")

    if args.details:
        with open(args.details, "w", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=list(details[0]))
            writer.writeheader()
            writer.writerows(details)
        print(f"\nĐã ghi chi tiết từng CV vào {args.details}")


if __name__ == "__main__":
    asyncio.run(main())
