import { pool } from "../db.js";

export const DEFAULT_MATCH_THRESHOLD = 0.6;

// Ngưỡng match lưu trong cấu hình hệ thống, dùng làm mặc định cho mọi lần matching.
// (bản cũ lưu vào DB nhưng matching_service không bao giờ đọc).
export async function getMatchThreshold() {
  const { rows } = await pool.query("SELECT value FROM system_config WHERE key = 'match_threshold'");
  const value = Number(rows[0]?.value);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : DEFAULT_MATCH_THRESHOLD;
}
