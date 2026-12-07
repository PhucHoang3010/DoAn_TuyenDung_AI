import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { pool } from "../db.js";
import { HttpError } from "../utils/http.js";

async function userFromToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại", "TOKEN_INVALID");
  }
  // Đọc lại trạng thái từ DB ở MỖI request: tài khoản bị khoá mất quyền ngay lập tức
  // (bản cũ chỉ chặn lúc đăng nhập, token cũ vẫn dùng được thêm tối đa 7 ngày).
  const { rows } = await pool.query("SELECT id, email, role, status FROM users WHERE id = $1", [payload.id]);
  const user = rows[0];
  if (!user) throw new HttpError(401, "Tài khoản không còn tồn tại", "TOKEN_INVALID");
  if (!["candidate", "recruiter"].includes(user.role)) {
    throw new HttpError(403, "Vai trò tài khoản không còn được hỗ trợ", "ROLE_UNSUPPORTED");
  }
  if (user.status === "locked") {
    throw new HttpError(403, "Tài khoản đã bị khoá, vui lòng liên hệ bộ phận hỗ trợ", "ACCOUNT_LOCKED");
  }
  return user;
}

const bearer = (req) => {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
};

export async function requireAuth(req, res, next) {
  const token = bearer(req);
  if (!token) throw new HttpError(401, "Bạn cần đăng nhập để thực hiện thao tác này", "TOKEN_MISSING");
  req.user = await userFromToken(token);
  next();
}

// Cho các trang công khai: có token hợp lệ thì gắn req.user, không có cũng không sao
export async function optionalAuth(req, res, next) {
  const token = bearer(req);
  req.user = null;
  if (token) {
    try {
      req.user = await userFromToken(token);
    } catch {
      req.user = null;
    }
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      throw new HttpError(403, "Bạn không có quyền thực hiện thao tác này", "FORBIDDEN");
    }
    next();
  };
}

