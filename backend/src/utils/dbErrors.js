// Đổi lỗi kết nối/khởi tạo PostgreSQL thành hướng dẫn sửa cụ thể bằng tiếng Việt.
export function describeDbError(err, databaseUrl) {
  const where = (() => {
    try {
      const u = new URL(databaseUrl);
      return `${u.hostname}:${u.port || 5432}/${u.pathname.slice(1)}`;
    } catch {
      return databaseUrl;
    }
  })();

  if (err.code === "ECONNREFUSED") {
    return `Không kết nối được PostgreSQL tại ${where}. Docker đã bật chưa? Chạy: docker compose up -d`;
  }
  if (err.code === "28P01") {
    return (
      `Sai tài khoản/mật khẩu PostgreSQL tại ${where}. Thường do máy đã cài sẵn một PostgreSQL khác ` +
      `chiếm cổng 5432 (không phải DB trong Docker). Tắt PostgreSQL đó, hoặc sửa DATABASE_URL trong .env.`
    );
  }
  if (err.code === "3D000") {
    return `Chưa có database tại ${where}. Chạy: docker compose up -d (hoặc tạo database rồi chạy npm run db:init).`;
  }
  if (/vector/.test(err.message || "") && /extension/i.test(err.message || "")) {
    return "PostgreSQL chưa cài extension pgvector. Hãy dùng DB trong Docker (image pgvector/pgvector) theo README.";
  }
  return `Lỗi PostgreSQL tại ${where}: ${err.message}`;
}
