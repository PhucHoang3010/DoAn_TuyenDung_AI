import dotenv from "dotenv";
dotenv.config();

// Kiểm tra cấu hình ngay khi khởi động: thiếu JWT_SECRET trước đây chỉ lộ ra khi
// có người đăng nhập (jwt.sign ném lỗi) và làm sập cả server.
function required(name, minLength = 1) {
  const value = process.env[name];
  if (!value || value.length < minLength) {
    console.error(
      `[config] Thiếu biến môi trường ${name}` +
        (minLength > 1 ? ` (tối thiểu ${minLength} ký tự)` : "") +
        ". Xem backend/.env.example"
    );
    process.exit(1);
  }
  return value;
}

const trimSlash = (url) => url.replace(/\/+$/, "");

export const config = {
  port: Number(process.env.PORT || 8000),
  isProduction: process.env.NODE_ENV === "production",
  databaseUrl: process.env.DATABASE_URL || "postgresql://user:pass@localhost:5432/recruitment",
  jwtSecret: required("JWT_SECRET", 32),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  internalApiKey: required("INTERNAL_API_KEY", 16),
  matchingServiceUrl: trimSlash(process.env.MATCHING_SERVICE_URL || "http://127.0.0.1:8001"),
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
