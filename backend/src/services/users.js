import { pool } from "../db.js";

// Thông tin người dùng + hồ sơ theo vai trò, dùng cho /auth/login và /auth/me
export async function getUserSummary(userId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.role, u.status, u.created_at,
            cp.full_name, cp.phone, cp.headline, cp.location,
            rp.company_name, rp.tax_code, rp.website
     FROM users u
     LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
     LEFT JOIN recruiter_profiles rp ON rp.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  const u = rows[0];
  if (!u) return null;

  const base = { id: u.id, email: u.email, role: u.role, status: u.status, created_at: u.created_at };
  if (u.role === "candidate") {
    return {
      ...base,
      display_name: u.full_name || u.email,
      profile: { full_name: u.full_name, phone: u.phone, headline: u.headline, location: u.location },
    };
  }
  if (u.role === "recruiter") {
    return {
      ...base,
      display_name: u.company_name || u.email,
      profile: { company_name: u.company_name, tax_code: u.tax_code, website: u.website },
    };
  }
  return { ...base, display_name: u.email, profile: {} };
}
