import { app } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db.js";
import { findMissingColumns, SCHEMA_FIX_HELP } from "./services/schemaCheck.js";
import { describeDbError } from "./utils/dbErrors.js";

// Lưới an toàn cuối cùng: ghi log thay vì để process chết âm thầm
process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});

try {
  await pool.query("SELECT 1");
} catch (err) {
  console.error(`[db] ${describeDbError(err, config.databaseUrl)}`);
  process.exit(1);
}

// Kiểm tra cấu trúc bảng ngay khi khởi động: DB còn schema của bản cũ là nguyên nhân
// phổ biến nhất khiến đăng ký/đăng nhập báo "Lỗi hệ thống".
const missing = await findMissingColumns();
if (missing.length) {
  console.error(
    `[db] Cơ sở dữ liệu chưa đúng cấu trúc của phiên bản này (thiếu: ${missing.join(", ")}).\n` +
      "     Nếu chạy tiếp, đăng ký/đăng nhập sẽ báo \"Lỗi hệ thống\".\n" +
      SCHEMA_FIX_HELP
  );
  process.exit(1);
}

app.listen(config.port, () => {
  console.log(`Backend chạy tại http://localhost:${config.port}`);
});
