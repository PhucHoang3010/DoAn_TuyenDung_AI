"""
matching_service.py
--------------------
Lõi của UC-03 (ứng viên tìm JD) và UC-07 (nhà tuyển dụng tìm ứng viên).

Chiến lược matching kết hợp 2 lớp:
1. Semantic similarity (embedding, pgvector)  -> bắt được ý nghĩa, không chỉ từ khoá
2. Skill overlap (bảng skills dùng chung)      -> giải thích được "khớp gì, thiếu gì"

Điểm cuối cùng = trọng số giữa 2 lớp (ALPHA). Hai chiều UC-03/UC-07 dùng CHUNG
công thức (bản cũ: chiều UC-07 chỉ dùng điểm ngữ nghĩa).
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any, Iterable

import asyncpg

# Trọng số kết hợp: 70% ngữ nghĩa + 30% trùng kỹ năng.
# Đặt làm hằng số ở đây để dễ giải trình và tinh chỉnh khi làm thực nghiệm (chương đánh giá).
ALPHA_SEMANTIC = 0.7
ALPHA_SKILL = 0.3

# Mở rộng danh sách ứng viên HNSW (mặc định 40) vì lọc WHERE diễn ra SAU khi quét index,
# tránh trường hợp trả về ít kết quả hơn mong đợi.
HNSW_EF_SEARCH = 200


def compute_skill_match(
    candidate_skills: Iterable[str],
    required: Iterable[str],
    optional: Iterable[str],
) -> tuple[float, list[str], list[str]]:
    """Trả về (tỉ lệ kỹ năng khớp trên tổng kỹ năng JD, kỹ năng khớp, kỹ năng BẮT BUỘC còn thiếu)."""
    have = set(candidate_skills)
    required, optional = set(required), set(optional)
    jd_all = required | optional
    matched = have & jd_all
    missing = required - have  # chỉ cảnh báo thiếu kỹ năng BẮT BUỘC
    score = len(matched) / len(jd_all) if jd_all else 0.0
    return score, sorted(matched), sorted(missing)


def combine_scores(semantic_score: float, skill_score: float) -> float:
    return ALPHA_SEMANTIC * semantic_score + ALPHA_SKILL * skill_score


def _clamp01(value: float | None) -> float:
    return max(0.0, min(1.0, float(value or 0.0)))


@dataclass
class MatchResult:
    job_posting_id: str
    title: str
    semantic_score: float          # 0..1, từ cosine similarity
    skill_match_score: float       # 0..1, tỉ lệ kỹ năng khớp
    final_score: float             # điểm tổng hợp, dùng để xếp hạng và so threshold
    matched_skills: list[str] = field(default_factory=list)
    missing_skills: list[str] = field(default_factory=list)
    location: str | None = None
    salary_min: int | None = None
    salary_max: int | None = None
    company_name: str | None = None
    industry_code: str | None = None
    industry_name: str | None = None

    def as_dict(self) -> dict[str, Any]:
        return {
            "job_posting_id": self.job_posting_id,
            "title": self.title,
            "company_name": self.company_name,
            "industry_code": self.industry_code,
            "industry_name": self.industry_name,
            "location": self.location,
            "salary_min": self.salary_min,
            "salary_max": self.salary_max,
            "match_percent": round(self.final_score * 100, 1),
            "semantic_score": round(self.semantic_score, 3),
            "skill_match_score": round(self.skill_match_score, 3),
            "matched_skills": self.matched_skills,
            "missing_skills": self.missing_skills,
        }


async def _jd_skill_map(conn: asyncpg.Connection, job_ids: list) -> dict:
    """Lấy kỹ năng của nhiều JD trong 1 truy vấn (bản cũ: 1 truy vấn cho mỗi JD)."""
    rows = await conn.fetch(
        "SELECT js.job_posting_id, s.name, js.is_required FROM jd_skills js "
        "JOIN skills s ON s.id = js.skill_id WHERE js.job_posting_id = ANY($1::uuid[])",
        job_ids,
    )
    result: dict = defaultdict(lambda: {"required": set(), "optional": set()})
    for r in rows:
        result[r["job_posting_id"]]["required" if r["is_required"] else "optional"].add(r["name"])
    return result


async def find_matching_jobs(
    pool: asyncpg.Pool,
    cv_id: str,
    threshold: float = 0.6,
    top_k: int = 30,
    limit: int = 10,
    location_filter: str | None = None,
    industry_filter: str | None = None,
) -> list[MatchResult]:
    """
    UC-03: từ 1 CV, tìm top JD phù hợp nhất.
    1. Lấy embedding CV
    2. Truy vấn pgvector lấy top_k JD gần nhất (cosine distance), lọc status/địa điểm/ngành trong SQL
    3. Tính skill overlap, tổng hợp điểm, lọc theo threshold
    4. Sắp xếp giảm dần, trả kết quả
    """
    async with pool.acquire() as conn:
        cv_row = await conn.fetchrow("SELECT embedding FROM cvs WHERE id = $1", cv_id)
        if cv_row is None or cv_row["embedding"] is None:
            raise LookupError(f"CV {cv_id} không tồn tại hoặc chưa có embedding — cần chạy UC-02 trước")

        cv_skills = {
            r["name"] for r in await conn.fetch(
                "SELECT s.name FROM cv_skills cs JOIN skills s ON s.id = cs.skill_id WHERE cs.cv_id = $1",
                cv_id,
            )
        }

        async with conn.transaction():
            await conn.execute(f"SET LOCAL hnsw.ef_search = {HNSW_EF_SEARCH}")
            job_rows = await conn.fetch(
                """
                SELECT j.id, j.title, j.location, j.salary_min, j.salary_max, rp.company_name,
                       j.industry_code, i.name AS industry_name,
                       1 - (j.embedding <=> $1) AS semantic_score
                FROM job_postings j
                LEFT JOIN recruiter_profiles rp ON rp.user_id = j.recruiter_id
                LEFT JOIN industries i ON i.code = j.industry_code
                WHERE j.status = 'open'
                  AND j.embedding IS NOT NULL
                  AND ($2::text IS NULL OR j.location ILIKE '%' || $2 || '%')
                  AND ($4::text IS NULL OR j.industry_code = $4)
                ORDER BY j.embedding <=> $1
                LIMIT $3
                """,
                cv_row["embedding"], location_filter, top_k, industry_filter,
            )
        skill_map = await _jd_skill_map(conn, [r["id"] for r in job_rows])

    results: list[MatchResult] = []
    for job in job_rows:
        semantic = _clamp01(job["semantic_score"])
        jd = skill_map[job["id"]]
        skill_score, matched, missing = compute_skill_match(cv_skills, jd["required"], jd["optional"])
        final_score = combine_scores(semantic, skill_score)
        if final_score >= threshold:
            results.append(MatchResult(
                job_posting_id=str(job["id"]),
                title=job["title"],
                semantic_score=semantic,
                skill_match_score=skill_score,
                final_score=final_score,
                matched_skills=matched,
                missing_skills=missing,
                location=job["location"],
                salary_min=job["salary_min"],
                salary_max=job["salary_max"],
                company_name=job["company_name"],
                industry_code=job["industry_code"],
                industry_name=job["industry_name"],
            ))

    results.sort(key=lambda r: r.final_score, reverse=True)
    return results[:limit]


async def find_matching_candidates(
    pool: asyncpg.Pool,
    job_posting_id: str,
    threshold: float = 0.6,
    top_k: int = 50,
    limit: int = 20,
) -> list[dict[str, Any]]:
    """
    UC-07: từ 1 JD, tìm ứng viên phù hợp nhất.
    - Chỉ lấy CV MỚI NHẤT của mỗi ứng viên (bản cũ trả trùng 1 người nhiều lần).
    - Bỏ qua tài khoản bị khoá và CV chưa có embedding.
    - Dùng cùng công thức điểm với UC-03.
    """
    async with pool.acquire() as conn:
        job_row = await conn.fetchrow("SELECT embedding FROM job_postings WHERE id = $1", job_posting_id)
        if job_row is None or job_row["embedding"] is None:
            raise LookupError(f"JD {job_posting_id} không tồn tại hoặc chưa có embedding")

        jd_skill_rows = await conn.fetch(
            "SELECT s.name, js.is_required FROM jd_skills js "
            "JOIN skills s ON s.id = js.skill_id WHERE js.job_posting_id = $1",
            job_posting_id,
        )
        required = {r["name"] for r in jd_skill_rows if r["is_required"]}
        optional = {r["name"] for r in jd_skill_rows if not r["is_required"]}

        rows = await conn.fetch(
            """
            WITH latest AS (
                SELECT DISTINCT ON (c.user_id) c.id, c.user_id, c.total_score, c.embedding
                FROM cvs c
                JOIN users u ON u.id = c.user_id
                WHERE c.embedding IS NOT NULL AND u.status = 'active' AND u.role = 'candidate'
                ORDER BY c.user_id, c.uploaded_at DESC
            )
            SELECT id, user_id, total_score, 1 - (embedding <=> $1) AS semantic_score
            FROM latest
            ORDER BY embedding <=> $1
            LIMIT $2
            """,
            job_row["embedding"], top_k,
        )
        cv_skill_rows = await conn.fetch(
            "SELECT cs.cv_id, s.name FROM cv_skills cs JOIN skills s ON s.id = cs.skill_id "
            "WHERE cs.cv_id = ANY($1::uuid[])",
            [r["id"] for r in rows],
        )

    cv_skills: dict = defaultdict(set)
    for r in cv_skill_rows:
        cv_skills[r["cv_id"]].add(r["name"])

    results = []
    for r in rows:
        semantic = _clamp01(r["semantic_score"])
        skill_score, matched, missing = compute_skill_match(cv_skills[r["id"]], required, optional)
        final_score = combine_scores(semantic, skill_score)
        if final_score < threshold:
            continue
        results.append({
            "cv_id": str(r["id"]),
            "user_id": str(r["user_id"]),
            "cv_quality_score": r["total_score"],
            "match_percent": round(final_score * 100, 1),
            "semantic_score": round(semantic, 3),
            "skill_match_score": round(skill_score, 3),
            "matched_skills": matched,
            "missing_skills": missing,
        })
    results.sort(key=lambda item: item["match_percent"], reverse=True)
    return results[:limit]
