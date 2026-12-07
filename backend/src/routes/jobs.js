import { Router } from "express";
import { pool } from "../db.js";
import { optionalAuth } from "../middleware/auth.js";
import { JOB_SKILLS_SQL } from "../services/jobs.js";
import { HttpError, likePattern, pagination, text, uuid } from "../utils/http.js";

const router = Router();

// Danh sách tin đang tuyển (công khai)
router.get("/", async (req, res) => {
  const q = text(req.query.q, "từ khoá", { max: 100 });
  const location = text(req.query.location, "địa điểm", { max: 100 });
  const skill = text(req.query.skill, "kỹ năng", { max: 50 });
  const industry = text(req.query.industry, "ngành nghề", { max: 40 });
  const { page, pageSize, offset } = pagination(req.query);

  const { rows } = await pool.query(
    `SELECT j.id, j.title, j.location, j.employment_type, j.salary_min, j.salary_max, j.created_at,
            j.industry_code, i.name AS industry_name,
            rp.company_name, LEFT(j.description, 240) AS excerpt,
            ${JOB_SKILLS_SQL} AS skills,
            COUNT(*) OVER() AS total
     FROM job_postings j
     JOIN recruiter_profiles rp ON rp.user_id = j.recruiter_id
     LEFT JOIN industries i ON i.code = j.industry_code
     WHERE j.status = 'open'
       AND ($1::text IS NULL OR j.title ILIKE $1 OR j.description ILIKE $1 OR rp.company_name ILIKE $1)
       AND ($2::text IS NULL OR j.location ILIKE $2)
       AND ($3::text IS NULL OR EXISTS (
             SELECT 1 FROM jd_skills js JOIN skills s ON s.id = js.skill_id
             WHERE js.job_posting_id = j.id AND s.name = $3))
       AND ($6::text IS NULL OR j.industry_code = $6)
     ORDER BY j.created_at DESC
     LIMIT $4 OFFSET $5`,
    [q && likePattern(q), location && likePattern(location), skill, pageSize, offset, industry]
  );
  const total = rows.length ? Number(rows[0].total) : 0;
  res.json({
    items: rows.map(({ total: _total, ...job }) => job),
    total,
    page,
    page_size: pageSize,
  });
});

// Thống kê nhỏ cho trang chủ + bộ lọc địa điểm / ngành nghề
router.get("/meta", async (req, res) => {
  const [locations, stats, industries] = await Promise.all([
    pool.query(
      `SELECT location, COUNT(*)::int AS count FROM job_postings
       WHERE status = 'open' AND location IS NOT NULL GROUP BY location ORDER BY count DESC, location`
    ),
    pool.query(
      `SELECT (SELECT COUNT(*) FROM job_postings WHERE status = 'open')::int AS open_jobs,
              (SELECT COUNT(*) FROM recruiter_profiles)::int AS companies,
              (SELECT COUNT(*) FROM cvs)::int AS analyzed_cvs,
              (SELECT COUNT(DISTINCT industry_code) FROM job_postings WHERE status = 'open')::int AS industries`
    ),
    pool.query(
      `SELECT i.code, i.name, COUNT(j.id)::int AS count
       FROM industries i
       LEFT JOIN job_postings j ON j.industry_code = i.code AND j.status = 'open'
       GROUP BY i.code, i.name, i.sort_order
       ORDER BY i.sort_order`
    ),
  ]);
  res.json({ locations: locations.rows, stats: stats.rows[0], industries: industries.rows });
});

// Chi tiết tin: công khai nếu đang tuyển; chủ tin xem được mọi trạng thái.
router.get("/:id", optionalAuth, async (req, res) => {
  const id = uuid(req.params.id, "Mã tin tuyển dụng");
  const { rows } = await pool.query(
    `SELECT j.id, j.recruiter_id, j.title, j.description, j.location, j.employment_type,
            j.salary_min, j.salary_max, j.status, j.created_at, j.updated_at,
            j.industry_code, i.name AS industry_name,
            rp.company_name, rp.website AS company_website,
            ${JOB_SKILLS_SQL} AS skills
     FROM job_postings j
     JOIN recruiter_profiles rp ON rp.user_id = j.recruiter_id
     LEFT JOIN industries i ON i.code = j.industry_code
     WHERE j.id = $1`,
    [id]
  );
  const job = rows[0];
  const canSeeAnyStatus = req.user?.id === job?.recruiter_id;
  if (!job || (job.status !== "open" && !canSeeAnyStatus)) {
    throw new HttpError(404, "Tin tuyển dụng không tồn tại hoặc đã đóng");
  }

  let application = null;
  if (req.user?.role === "candidate") {
    const app = await pool.query(
      "SELECT id, status, applied_at FROM applications WHERE job_posting_id = $1 AND candidate_id = $2",
      [id, req.user.id]
    );
    application = app.rows[0] ?? null;
  }
  const { recruiter_id: _recruiterId, ...publicJob } = job;
  res.json({ ...publicJob, application });
});

export default router;
