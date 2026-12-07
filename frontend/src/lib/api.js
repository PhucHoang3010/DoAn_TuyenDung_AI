// Mọi request đi qua backend Node. Mặc định /api (Vite proxy), đổi bằng VITE_API_BASE nếu cần.
const API_BASE = (import.meta.env.VITE_API_BASE || "/api").replace(/\/+$/, "");
const TOKEN_KEY = "talentmatch_token";

export class ApiError extends Error {
  constructor(status, message, code, data) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* trình duyệt chặn localStorage: phiên chỉ tồn tại trong tab hiện tại */
    }
  },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export async function api(path, { method = "GET", body, form, query, signal } = {}) {
  const url = new URL(API_BASE + path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
    });
  }
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, { method, headers, body: payload, signal });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(0, "Không kết nối được máy chủ. Kiểm tra backend đã chạy chưa.", "NETWORK");
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.detail || "Có lỗi xảy ra, vui lòng thử lại";
    if (response.status === 401 && token) onUnauthorized();
    throw new ApiError(response.status, typeof message === "string" ? message : "Dữ liệu không hợp lệ", data?.code, data);
  }
  return data;
}
