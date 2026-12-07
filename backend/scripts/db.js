// Công cụ CSDL không cần Docker CLI hay psql:
//   npm run db:init              -> chạy db/schema.sql (tạo mới hoặc nâng cấp, GIỮ dữ liệu)
//   npm run db:reset -- --yes    -> XOÁ toàn bộ bảng rồi tạo lại từ đầu
// Đọc DATABASE_URL từ backend/.env (không cần JWT_SECRET).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";
import { describeDbError } from "../src/utils/dbErrors.js";

dotenv.config();
const here = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_FILE = path.resolve(here, "../../db/schema.sql");
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://user:pass@localhost:5432/recruitment";

const [command, ...flags] = process.argv.slice(2);
if (!["init", "reset"].includes(command)) {
  console.log("Cách dùng: npm run db:init  |  npm run db:reset -- --yes");
  process.exit(1);
}
if (command === "reset" && !flags.includes("--yes")) {
  console.log("db:reset sẽ XOÁ TOÀN BỘ dữ liệu. Chạy lại kèm xác nhận: npm run db:reset -- --yes");
  process.exit(1);
}

const client = new pg.Client({ connectionString: DATABASE_URL });
try {
  await client.connect();
  if (command === "reset") {
    await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    console.log("Đã xoá toàn bộ bảng cũ.");
  }
  await client.query(fs.readFileSync(SCHEMA_FILE, "utf8"));
  console.log(`Đã áp dụng ${path.relative(process.cwd(), SCHEMA_FILE)} — cấu trúc CSDL đã đúng phiên bản hiện tại.`);
  console.log("Bước tiếp theo (nếu chưa có dữ liệu mẫu): cd ../matching_service && python seed_data.py");
  if (command === "reset") {
    // Kiểu vector được tạo lại với mã (OID) mới -> kết nối cũ của dịch vụ AI không đọc/ghi embedding được nữa
    console.log("Lưu ý: nếu dịch vụ AI (uvicorn main:app) đang chạy, hãy tắt (Ctrl+C) và chạy lại nó, nếu không tải CV sẽ báo lỗi.");
  }
} catch (err) {
  console.error(`[db] ${describeDbError(err, DATABASE_URL)}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
