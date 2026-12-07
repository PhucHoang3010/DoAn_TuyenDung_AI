import { Router } from "express";
import { pool, withTransaction } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { CV_SKILLS_SQL, JOB_SKILLS_SQL, parseJobPayload, replaceJobSkills } from "../services/jobs.js";
import { matching, tryIndexJob } from "../services/matching.js";
import { getMatchThreshold } from "../services/settings.js";
import { skillDisplayNames, withDisplayNames } from "../services/skills.js";
import { moderationFlags } from "../utils/moderation.js";
import { HttpError, bodyOf, oneOf, ratio, text, uuid } from "../utils/http.js";

const router = Router();
router.use(requireAuth, requireRole("recruiter"));

router.get("/notifications", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT n.id, n.application_id, n.notification_type, n.message, n.created_at, n.read_at,
            a.status, j.id AS job_id, j.title AS job_title,
            cp.full_name AS candidate_name
     FROM recruiter_notifications n
     JOIN applications a ON a.id = n.application_id
     JOIN job_postings j ON j.id = a.job_posting_id
     LEFT JOIN candidate_profiles cp ON cp.user_id = a.candidate_id
     WHERE n.recruiter_id = $1
     ORDER BY n.created_at DESC
     LIMIT 30`,
    [req.user.id]
  );
  res.json(rows);
});

router.patch("/notifications/:id/read", async (req, res) => {
  const id = uuid(req.params.id, "Mã thông báo");
  const { rows } = await pool.query(
    "UPDATE recruiter_notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND recruiter_id = $2 RETURNING id, read_at",
    [id, req.user.id]
  );
  if (!rows.length) throw new HttpError(404, "Không tìm thấy thông báo");
  res.json(rows[0]);
});

async function ownJob(jobId, recruiterId) {
  const { rows } = await pool.query(
    `SELECT j.id, j.title, j.description, j.location, j.employment_type, j.salary_min, j.salary_max,
            j.industry_code, i.name AS industry_name,
            j.status, j.rejection_reason, j.created_at, j.updated_at, (j.embedding IS NOT NULL) AS indexed,
            ${JOB_SKILLS_SQL} AS skills
     FROM job_postings j
     LEFT JOIN industries i ON i.code = j.industry_code
     WHERE j.id = $1 AND j.recruiter_id = $2`,
    [jobId, recruiterId]
  );
  if (!rows.length) throw new HttpError(404, "Không tìm thấy tin tuyển dụng của bạn");
  return rows[0];
}

// UC-06: danh sách tin của tôi
router.get("/jobs", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT j.id, j.title, j.location, j.employment_type, j.salary_min, j.salary_max, j.status,
            j.rejection_reason, j.created_at, j.updated_at, i.name AS industry_name,
            COUNT(a.id)::int AS application_count,
            COUNT(a.id) FILTER (WHERE a.status = 'pending')::int AS pending_count
     FROM job_postings j
     LEFT JOIN applications a ON a.job_posting_id = j.id
     LEFT JOIN industries i ON i.code = j.industry_code
     WHERE j.recruiter_id = $1
     GROUP BY j.id, i.name
     ORDER BY j.created_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

// Nhà tuyển dụng đăng tin công khai ngay và tự quản lý trạng thái tin.
router.post("/jobs", async (req, res) => {
  const job = await parseJobPayload(bodyOf(req));
  const jobId = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO job_postings (recruiter_id, title, description, location, employment_type, salary_min, salary_max,
                                 industry_code, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open') RETURNING id`,
      [req.user.id, job.title, job.description, job.location, job.employment_type, job.salary_min, job.salary_max,
       job.industry_code]
    );
    await replaceJobSkills(client, rows[0].id, job.skills);
    return rows[0].id;
  });
  const indexed = await tryIndexJob(jobId);
  res.status(201).json({
    ...(await ownJob(jobId, req.user.id)),
    indexed,
    moderation_flags: moderationFlags(job.title, job.description),
  });
});

router.get("/jobs/:id", async (req, res) => {
  const job = await ownJob(uuid(req.params.id, "Mã tin tuyển dụng"), req.user.id);
  res.json({ ...job, moderation_flags: moderationFlags(job.title, job.description) });
});

// Chỉnh sửa tin đã đóng/từ chối sẽ công khai lại ngay sau khi lưu.
router.put("/jobs/:id", async (req, res) => {
  const id = uuid(req.params.id, "Mã tin tuyển dụng");
  await ownJob(id, req.user.id);
  const job = await parseJobPayload(bodyOf(req));
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE job_postings
       SET title = $3, description = $4, location = $5, employment_type = $6, salary_min = $7, salary_max = $8,
           industry_code = $9, status = 'open',
           rejection_reason = NULL, embedding = NULL, updated_at = now()
       WHERE id = $1 AND recruiter_id = $2`,
      [id, req.user.id, job.title, job.description, job.location, job.employment_type, job.salary_min, job.salary_max,
       job.industry_code]
    );
    await replaceJobSkills(client, id, job.skills);
  });
  const indexed = await tryIndexJob(id);
  res.json({ ...(await ownJob(id, req.user.id)), indexed, moderation_flags: moderationFlags(job.title, job.description) });
});

// Đóng tin (ngừng nhận hồ sơ). Sửa tin sẽ công khai lại ngay.
router.patch("/jobs/:id/close", async (req, res) => {
  const id = uuid(req.params.id, "Mã tin tuyển dụng");
  const { rows } = await pool.query(
    `UPDATE job_postings SET status = 'closed', updated_at = now()
     WHERE id = $1 AND recruiter_id = $2 AND status IN ('open', 'pending_review') RETURNING id`,
    [id, req.user.id]
  );
  if (!rows.length) throw new HttpError(409, "Chỉ đóng được tin đang hoạt động");
  res.json(await ownJob(id, req.user.id));
});

// UC-07 (ứng viên đã nộp đơn)
router.get("/jobs/:id/applications", async (req, res) => {
  const id = uuid(req.params.id, "Mã tin tuyển dụng");
  const job = await ownJob(id, req.user.id);
  const { rows } = await pool.query(
    `SELECT a.id, a.status, a.applied_at, a.updated_at, a.cover_letter,
            a.interview_response, a.interview_responded_at,
            u.email, cp.full_name, cp.phone, cp.headline, cp.location,
            c.id AS cv_id, c.file_name AS cv_file_name, c.total_score AS cv_score,
            ${CV_SKILLS_SQL} AS cv_skills
     FROM applications a
     JOIN users u ON u.id = a.candidate_id
     LEFT JOIN candidate_profiles cp ON cp.user_id = a.candidate_id
     JOIN cvs c ON c.id = a.cv_id
     WHERE a.job_posting_id = $1
     ORDER BY a.applied_at DESC`,
    [id]
  );
  // So khớp kỹ năng của từng hồ sơ với yêu cầu tin để nhà tuyển dụng sàng lọc nhanh
  const required = job.skills.filter((s) => s.is_required);
  res.json(
    rows.map((row) => {
      const have = new Set(row.cv_skills.map((s) => s.name));
      return {
        ...row,
        matched_skills: job.skills.filter((s) => have.has(s.name)),
        missing_skills: required.filter((s) => !have.has(s.name)),
      };
    })
  );
});

// UC-07 (AI gợi ý ứng viên phù hợp trong toàn bộ hồ sơ)
router.get("/jobs/:id/candidates", async (req, res) => {
  const id = uuid(req.params.id, "Mã tin tuyển dụng");
  const job = await ownJob(id, req.user.id);
  if (!job.indexed) {
    const ok = await tryIndexJob(id);
    if (!ok) throw new HttpError(503, "Chưa tạo được dữ liệu AI cho tin này, vui lòng thử lại sau", "AI_UNAVAILABLE");
  }
  const threshold = ratio(req.query.threshold) ?? (await getMatchThreshold());
  const data = await matching.candidatesForJob(id, { threshold, limit: 30 });
  const userIds = data.results.map((r) => r.user_id);
  const profiles = await pool.query(
    `SELECT cp.user_id, cp.full_name, cp.headline, cp.location,
            EXISTS (SELECT 1 FROM applications a WHERE a.candidate_id = cp.user_id AND a.job_posting_id = $2) AS has_applied
     FROM candidate_profiles cp WHERE cp.user_id = ANY($1::uuid[])`,
    [userIds, id]
  );
  const byId = new Map(profiles.rows.map((p) => [p.user_id, p]));
  const names = await skillDisplayNames();
  res.json({
    threshold,
    // Không trả email/SĐT của người chưa ứng tuyển: chỉ hiển thị hồ sơ tóm tắt
    results: data.results.map(({ user_id: userId, ...r }) => ({
      ...r,
      matched_skills: withDisplayNames(r.matched_skills, names),
      missing_skills: withDisplayNames(r.missing_skills, names),
      full_name: byId.get(userId)?.full_name ?? "Ứng viên",
      headline: byId.get(userId)?.headline ?? null,
      location: byId.get(userId)?.location ?? null,
      has_applied: byId.get(userId)?.has_applied ?? false,
    })),
  });
});

async function ownApplication(applicationId, recruiterId) {
  const { rows } = await pool.query(
    `SELECT a.id, a.cv_id FROM applications a
     JOIN job_postings j ON j.id = a.job_posting_id
     WHERE a.id = $1 AND j.recruiter_id = $2`,
    [applicationId, recruiterId]
  );
  if (!rows.length) throw new HttpError(404, "Không tìm thấy đơn ứng tuyển");
  return rows[0];
}

router.patch("/applications/:id", async (req, res) => {
  const id = uuid(req.params.id, "Mã đơn ứng tuyển");
  const body = bodyOf(req);
  const status = oneOf(body.status, ["pending", "reviewed", "accepted", "rejected"], "Trạng thái");
  const message = text(body.message, "nội dung thông báo", {
    required: ["accepted", "rejected"].includes(status),
    min: 10,
    max: 2000,
  });
  const application = await withTransaction(async (client) => {
    const { rows: currentRows } = await client.query(
      `SELECT a.candidate_id, a.status
       FROM applications a
       JOIN job_postings j ON j.id = a.job_posting_id
       WHERE a.id = $1 AND j.recruiter_id = $2
       FOR UPDATE OF a`,
      [id, req.user.id]
    );
    if (!currentRows.length) throw new HttpError(404, "Không tìm thấy đơn ứng tuyển");

    const { rows } = await client.query(
      `UPDATE applications
       SET status = $2, updated_at = now(),
           interview_invite_sent_at = CASE
             WHEN $2 = 'accepted' THEN now()
             WHEN status IS DISTINCT FROM $2 THEN NULL
             ELSE interview_invite_sent_at
           END,
           interview_response = CASE
             WHEN $2 = 'accepted' OR status IS DISTINCT FROM $2 THEN NULL
             ELSE interview_response
           END,
           interview_responded_at = CASE
             WHEN $2 = 'accepted' OR status IS DISTINCT FROM $2 THEN NULL
             ELSE interview_responded_at
           END
       WHERE id = $1 RETURNING id, status, updated_at`,
      [id, status]
    );
    if (currentRows[0].status !== status || message) {
      const notificationMessage =
        message ??
        (status === "reviewed"
          ? "Nhà tuyển dụng đã xem hồ sơ của bạn và sẽ tiếp tục cập nhật tiến độ."
          : "Trạng thái hồ sơ ứng tuyển của bạn đã được cập nhật.");
      await client.query(
        `INSERT INTO candidate_application_notifications (candidate_id, application_id, status, message)
         VALUES ($1, $2, $3, $4)`,
        [currentRows[0].candidate_id, id, status, notificationMessage]
      );
    }
    return rows[0];
  });
  res.json(application);
});

// Xem CV của ứng viên ĐÃ nộp vào tin của mình
router.get("/applications/:id/cv", async (req, res) => {
  const id = uuid(req.params.id, "Mã đơn ứng tuyển");
  const application = await ownApplication(id, req.user.id);
  const { rows } = await pool.query(
    `SELECT c.id, c.file_name, c.raw_text, c.total_score, c.criteria, c.strengths, c.model_version, c.uploaded_at,
            ${CV_SKILLS_SQL} AS skills
     FROM cvs c WHERE c.id = $1`,
    [application.cv_id]
  );
  res.json(rows[0]);
});

export default router;
