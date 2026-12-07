import { pool } from "../db.js";

// Các cột mà phiên bản này cần. DB tạo bằng schema của bản cũ thiếu các cột này
// -> mọi lệnh đăng ký/đăng nhập đều lỗi "Lỗi hệ thống" (column ... does not exist).
const REQUIRED_COLUMNS = [
  "users.verify_token_hash",
  "candidate_profiles.headline",
  "recruiter_profiles.website",
  "cvs.criteria",
  "industries.code",
  "job_postings.industry_code",
  "job_postings.employment_type",
  "applications.candidate_id",
];

export async function findMissingColumns() {
  const { rows } = await pool.query(
    "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()"
  );
  const have = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
  return REQUIRED_COLUMNS.filter((col) => !have.has(col));
}

export const SCHEMA_FIX_HELP = [
  "Cách sửa (chạy trong thư mục backend):",
  "  npm run db:init              -> nâng cấp cấu trúc, GIỮ dữ liệu",
  "  npm run db:reset -- --yes    -> XOÁ toàn bộ dữ liệu và tạo lại từ đầu",
  "Sau đó chạy lại: cd ../matching_service && python seed_data.py",
].join("\n");
