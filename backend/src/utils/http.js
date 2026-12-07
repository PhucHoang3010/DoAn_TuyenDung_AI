// Lỗi có chủ đích, trả về client với status + thông báo tiếng Việt (+ mã lỗi cho frontend).
export class HttpError extends Error {
  constructor(status, detail, code) {
    super(detail);
    this.status = status;
    this.detail = detail;
    this.code = code;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Express 5 để req.body = undefined khi không có body JSON
export const bodyOf = (req) => (req.body && typeof req.body === "object" ? req.body : {});

export function uuid(value, label = "id") {
  if (typeof value !== "string" || !UUID_RE.test(value)) {
    throw new HttpError(400, `${label} không hợp lệ`);
  }
  return value;
}

export function text(value, label, { required = false, min = 0, max = 1000 } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw new HttpError(400, `Vui lòng nhập ${label}`);
    return null;
  }
  if (typeof value !== "string") throw new HttpError(400, `${capitalize(label)} không hợp lệ`);
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw new HttpError(400, `Vui lòng nhập ${label}`);
    return null;
  }
  if (trimmed.length < min) throw new HttpError(400, `${capitalize(label)} phải có ít nhất ${min} ký tự`);
  if (trimmed.length > max) throw new HttpError(400, `${capitalize(label)} tối đa ${max} ký tự`);
  return trimmed;
}

export function integer(value, label, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined || value === null || value === "") return null;
  const number = typeof value === "string" ? Number(value) : value;
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${label} phải là số nguyên trong khoảng ${min} - ${max}`);
  }
  return number;
}

export function oneOf(value, allowed, label) {
  if (!allowed.includes(value)) {
    throw new HttpError(400, `${label} phải là một trong: ${allowed.join(", ")}`);
  }
  return value;
}

export function email(value) {
  if (typeof value !== "string" || !EMAIL_RE.test(value.trim()) || value.length > 254) {
    throw new HttpError(400, "Email không hợp lệ");
  }
  return value.trim().toLowerCase();
}

// Ngưỡng 0..1 từ query string; trả null nếu không truyền
export function ratio(value, label = "threshold") {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 1) {
    throw new HttpError(400, `${label} phải là số trong khoảng 0 - 1`);
  }
  return number;
}

// Thoát ký tự đặc biệt của ILIKE để người dùng gõ "%" hay "_" không thành wildcard
export const likePattern = (value) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

export function pagination(query, { defaultSize = 12, maxSize = 50 } = {}) {
  const page = integer(query.page, "page", { min: 1, max: 10_000 }) ?? 1;
  const pageSize = integer(query.page_size, "page_size", { min: 1, max: maxSize }) ?? defaultSize;
  return { page, pageSize, offset: (page - 1) * pageSize };
}
