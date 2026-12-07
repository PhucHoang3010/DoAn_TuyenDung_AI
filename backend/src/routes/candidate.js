import { Router } from "express";
import multer from "multer";
import { pool, withTransaction } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { CV_SKILLS_SQL } from "../services/jobs.js";
import { matching } from "../services/matching.js";
import { getMatchThreshold } from "../services/settings.js";
import { skillDisplayNames, withDisplayNames } from "../services/skills.js";
import { HttpError, bodyOf, ratio, text, uuid } from "../utils/http.js";

const router = Router();
router.use(requireAuth, requireRole("candidate"));

const MAX_CV_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CV_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(pdf|docx)$/i.test(file.originalname);
    cb(ok ? null : new HttpError(400, "Chỉ chấp nhận file .pdf hoặc .docx"), ok);
  },
});

// Trình duyệt gửi tên file UTF-8 nhưng multer/busboy có thể đọc thành latin1 -> tên tiếng Việt bị lỗi font
function decodeFileName(name) {
  if ([...name].some((ch) => ch.charCodeAt(0) > 0xff)) return name;
  const decoded = Buffer.from(name, "latin1").toString("utf8");
  return decoded.includes("�") ? name : decoded;
}

async function ownCv(cvId, userId) {
  const { rows } = await pool.query("SELECT id FROM cvs WHERE id = $1 AND user_id = $2", [cvId, userId]);
  if (!rows.length) throw new HttpError(404, "Không tìm thấy CV");
}

// UC-02: upload CV -> backend xác thực user rồi mới chuyển file sang matching_service
router.post("/cvs", upload.single("file"), async (req, res) => {
  if (!req.file) throw new HttpError(400, "Vui lòng chọn file CV (.pdf hoặc .docx)");
  req.file.originalname = decodeFileName(req.file.originalname);
  const result = await matching.uploadCv(req.user.id, req.file);
  res.status(201).json(result);
});

router.get("/cvs", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.file_name, c.total_score, c.model_version, c.uploaded_at,
            ${CV_SKILLS_SQL} AS skills,
            (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id)::int AS application_count
     FROM cvs c WHERE c.user_id = $1
     ORDER BY c.uploaded_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

router.get("/cvs/:id", async (req, res) => {
  const id = uuid(req.params.id, "Mã CV");
  const { rows } = await pool.query(
    `SELECT c.id, c.file_name, c.raw_text, c.total_score, c.criteria, c.suggestions, c.strengths,
            c.model_version, c.uploaded_at, ${CV_SKILLS_SQL} AS skills
     FROM cvs c WHERE c.id = $1 AND c.user_id = $2`,
    [id, req.user.id]
  );
  if (!rows.length) throw new HttpError(404, "Không tìm thấy CV");
  res.json(rows[0]);
});

router.delete("/cvs/:id", async (req, res) => {
  const id = uuid(req.params.id, "Mã CV");
  await ownCv(id, req.user.id);
  const used = await pool.query("SELECT COUNT(*)::int AS n FROM applications WHERE cv_id = $1", [id]);
  if (used.rows[0].n > 0) {
    throw new HttpError(409, `CV đang được dùng cho ${used.rows[0].n} đơn ứng tuyển nên không thể xoá`);
  }
  await pool.query("DELETE FROM cvs WHERE id = $1 AND user_id = $2", [id, req.user.id]);
  res.status(204).end();
});

router.get("/notifications", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT n.id, n.application_id, n.status, n.message, n.created_at, n.read_at,
            j.id AS job_id, j.title AS job_title, rp.company_name,
            (n.status = 'accepted' AND a.status = 'accepted'
             AND a.interview_invite_sent_at IS NOT NULL
             AND a.interview_response IS NULL
             AND n.created_at >= a.interview_invite_sent_at) AS can_accept_interview,
            a.interview_response
     FROM candidate_application_notifications n
     JOIN applications a ON a.id = n.application_id
     JOIN job_postings j ON j.id = a.job_posting_id
     JOIN recruiter_profiles rp ON rp.user_id = j.recruiter_id
     WHERE n.candidate_id = $1
     ORDER BY n.created_at DESC
     LIMIT 30`,
    [req.user.id]
  );
  res.json(rows);
});

router.post("/applications/:id/interview-response", async (req, res) => {
  const id = uuid(req.params.id, "Mã đơn ứng tuyển");
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id, candidate_id, job_posting_id, status, interview_invite_sent_at, interview_response
       FROM applications
       WHERE id = $1 AND candidate_id = $2
       FOR UPDATE`,
      [id, req.user.id]
    );
    if (!rows.length) throw new HttpError(404, "Không tìm thấy đơn ứng tuyển");
    const application = rows[0];
    if (application.status !== "accepted" || !application.interview_invite_sent_at) {
      throw new HttpError(409, "Đơn này hiện không có lời mời phỏng vấn đang chờ xác nhận");
    }
    if (application.interview_response === "accepted") {
      return { interview_response: "accepted", already_confirmed: true };
    }

    const { rows: updated } = await client.query(
      `UPDATE applications
       SET interview_response = 'accepted', interview_responded_at = now(), updated_at = now()
       WHERE id = $1
       RETURNING interview_response, interview_responded_at`,
      [id]
    );
    await client.query(
      `INSERT INTO recruiter_notifications (recruiter_id, application_id, notification_type, message)
       SELECT j.recruiter_id, $1, 'interview_accepted', 'Ứng viên đã xác nhận tham gia phỏng vấn.'
       FROM job_postings j
       WHERE j.id = $2`,
      [id, application.job_posting_id]
    );
    await client.query(
      `UPDATE candidate_application_notifications
       SET read_at = COALESCE(read_at, now())
       WHERE candidate_id = $1 AND application_id = $2 AND status = 'accepted'
         AND created_at >= $3 AND read_at IS NULL`,
      [req.user.id, id, application.interview_invite_sent_at]
    );
    return updated[0];
  });
  res.json(result);
});

router.patch("/notifications/:id/read", async (req, res) => {
  const id = uuid(req.params.id, "Mã thông báo");
  const { rows } = await pool.query(
    "UPDATE candidate_application_notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND candidate_id = $2 RETURNING id, read_at",
    [id, req.user.id]
  );
  if (!rows.length) throw new HttpError(404, "Không tìm thấy thông báo");
  res.json(rows[0]);
});

// UC-03: việc làm phù hợp với 1 CV — mặc định dùng ngưỡng lưu trong cấu hình hệ thống.
router.get("/cvs/:id/matches", async (req, res) => {
  const id = uuid(req.params.id, "Mã CV");
  await ownCv(id, req.user.id);
  const defaultThreshold = await getMatchThreshold();
  const threshold = ratio(req.query.threshold) ?? defaultThreshold;
  const location = text(req.query.location, "địa điểm", { max: 100 });
  const industry = text(req.query.industry, "ngành nghề", { max: 40 });

  const data = await matching.jobsForCv(id, { threshold, location, industry, limit: 20 });
  const jobIds = data.results.map((r) => r.job_posting_id);
  const applied = await pool.query(
    "SELECT job_posting_id FROM applications WHERE candidate_id = $1 AND job_posting_id = ANY($2::uuid[])",
    [req.user.id, jobIds]
  );
  const appliedIds = new Set(applied.rows.map((r) => r.job_posting_id));
  const names = await skillDisplayNames();
  res.json({
    threshold,
    default_threshold: defaultThreshold,
    results: data.results.map((r) => ({
      ...r,
      matched_skills: withDisplayNames(r.matched_skills, names),
      missing_skills: withDisplayNames(r.missing_skills, names),
      has_applied: appliedIds.has(r.job_posting_id),
    })),
  });
});

// UC-04: ứng tuyển
router.post("/applications", async (req, res) => {
  const body = bodyOf(req);
  const cvId = uuid(body.cv_id, "Mã CV");
  const jobId = uuid(body.job_posting_id, "Mã tin tuyển dụng");
  const coverLetter = text(body.cover_letter, "thư giới thiệu", { max: 3000 });

  // Chỉ được nộp CV của chính mình (bản cũ không kiểm tra -> nộp được CV của người khác)
  await ownCv(cvId, req.user.id);

  const job = await pool.query("SELECT status, recruiter_id FROM job_postings WHERE id = $1", [jobId]);
  if (!job.rows.length || job.rows[0].status !== "open") {
    throw new HttpError(404, "Tin tuyển dụng không tồn tại hoặc đã đóng");
  }

  try {
    const application = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO applications (candidate_id, cv_id, job_posting_id, cover_letter)
         VALUES ($1, $2, $3, $4) RETURNING id, status, applied_at`,
        [req.user.id, cvId, jobId, coverLetter]
      );
      await client.query(
        "INSERT INTO recruiter_notifications (recruiter_id, application_id) VALUES ($1, $2)",
        [job.rows[0].recruiter_id, rows[0].id]
      );
      return rows[0];
    });
    res.status(201).json(application);
  } catch (err) {
    // 3a trong đặc tả UC-04: chặn ứng tuyển trùng
    if (err.code === "23505") throw new HttpError(409, "Bạn đã ứng tuyển tin này rồi", "ALREADY_APPLIED");
    throw err;
  }
});

router.get("/applications", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, a.status, a.applied_at, a.updated_at, a.cover_letter,
            a.interview_response, a.interview_responded_at,
            j.id AS job_posting_id, j.title, j.location, j.status AS job_status, rp.company_name,
            c.id AS cv_id, c.file_name AS cv_file_name, c.total_score AS cv_score
     FROM applications a
     JOIN job_postings j ON j.id = a.job_posting_id
     JOIN recruiter_profiles rp ON rp.user_id = j.recruiter_id
     JOIN cvs c ON c.id = a.cv_id
     WHERE a.candidate_id = $1
     ORDER BY a.applied_at DESC`,
    [req.user.id]
  );
  res.json(rows);
});

// Rút đơn khi nhà tuyển dụng chưa xử lý
router.delete("/applications/:id", async (req, res) => {
  const id = uuid(req.params.id, "Mã đơn ứng tuyển");
  const { rows } = await pool.query(
    "DELETE FROM applications WHERE id = $1 AND candidate_id = $2 AND status = 'pending' RETURNING id",
    [id, req.user.id]
  );
  if (!rows.length) throw new HttpError(409, "Chỉ rút được đơn đang chờ xử lý");
  res.status(204).end();
});

export default router;
