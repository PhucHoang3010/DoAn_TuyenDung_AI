import { pool } from "../db.js";
import { HttpError, integer, text } from "../utils/http.js";

// Danh sách kỹ năng của JD (alias bảng job_postings phải là j)
export const JOB_SKILLS_SQL = `COALESCE((
  SELECT json_agg(json_build_object('name', s.name, 'display_name', s.display_name, 'is_required', js.is_required)
                  ORDER BY js.is_required DESC, s.display_name)
  FROM jd_skills js JOIN skills s ON s.id = js.skill_id
  WHERE js.job_posting_id = j.id), '[]'::json)`;

// Danh sách kỹ năng của CV (alias bảng cvs phải là c)
export const CV_SKILLS_SQL = `COALESCE((
  SELECT json_agg(json_build_object('name', s.name, 'display_name', s.display_name) ORDER BY s.display_name)
  FROM cv_skills cs JOIN skills s ON s.id = cs.skill_id
  WHERE cs.cv_id = c.id), '[]'::json)`;

export const EMPLOYMENT_TYPES = ["Toàn thời gian", "Bán thời gian", "Thực tập", "Remote", "Hybrid"];
const MAX_SALARY = 2_000_000_000; // giới hạn cột INT

function skillList(value, label) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((s) => typeof s !== "string")) {
    throw new HttpError(400, `${label} phải là danh sách tên kỹ năng`);
  }
  return [...new Set(value.map((s) => s.trim()).filter(Boolean))];
}

// Kiểm tra dữ liệu form đăng/sửa tin (UC-05/06)
export async function parseJobPayload(body) {
  const job = {
    industry_code: text(body.industry_code, "ngành nghề", { required: true, max: 40 }),
    title: text(body.title, "tiêu đề", { required: true, min: 5, max: 150 }),
    description: text(body.description, "mô tả công việc", { required: true, min: 30, max: 10_000 }),
    location: text(body.location, "địa điểm", { max: 100 }),
    employment_type: text(body.employment_type, "hình thức làm việc", { max: 30 }),
    salary_min: integer(body.salary_min, "Lương tối thiểu", { min: 0, max: MAX_SALARY }),
    salary_max: integer(body.salary_max, "Lương tối đa", { min: 0, max: MAX_SALARY }),
  };
  const industry = await pool.query("SELECT 1 FROM industries WHERE code = $1", [job.industry_code]);
  if (!industry.rows.length) throw new HttpError(400, "Ngành nghề không có trong danh mục");
  if (job.employment_type && !EMPLOYMENT_TYPES.includes(job.employment_type)) {
    throw new HttpError(400, `Hình thức làm việc phải là một trong: ${EMPLOYMENT_TYPES.join(", ")}`);
  }
  if (job.salary_min !== null && job.salary_max !== null && job.salary_min > job.salary_max) {
    throw new HttpError(400, "Lương tối thiểu không được lớn hơn lương tối đa");
  }

  const required = skillList(body.required_skills, "Kỹ năng bắt buộc");
  const optional = skillList(body.optional_skills, "Kỹ năng ưu tiên").filter((s) => !required.includes(s));
  if (required.length + optional.length > 30) throw new HttpError(400, "Tối đa 30 kỹ năng cho một tin");

  const names = [...required, ...optional];
  const { rows } = await pool.query("SELECT id, name FROM skills WHERE name = ANY($1::text[])", [names]);
  const ids = new Map(rows.map((r) => [r.name, r.id]));
  const unknown = names.filter((n) => !ids.has(n));
  if (unknown.length) throw new HttpError(400, `Kỹ năng không có trong danh mục: ${unknown.join(", ")}`);

  job.skills = [
    ...required.map((name) => ({ id: ids.get(name), required: true })),
    ...optional.map((name) => ({ id: ids.get(name), required: false })),
  ];
  return job;
}

export async function replaceJobSkills(client, jobId, skills) {
  await client.query("DELETE FROM jd_skills WHERE job_posting_id = $1", [jobId]);
  if (skills.length) {
    await client.query(
      `INSERT INTO jd_skills (job_posting_id, skill_id, is_required)
       SELECT $1, unnest($2::uuid[]), unnest($3::boolean[])`,
      [jobId, skills.map((s) => s.id), skills.map((s) => s.required)]
    );
  }
}
