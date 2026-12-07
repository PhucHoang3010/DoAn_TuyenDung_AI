import { config } from "../config.js";
import { HttpError } from "../utils/http.js";

// Client gọi matching_service (FastAPI). Chỉ backend gọi được vì cần X-Internal-Key;
// user_id luôn lấy từ JWT đã xác thực, không lấy từ dữ liệu client gửi lên.
async function call(path, { method = "GET", body, headers = {}, timeoutMs = 120_000 } = {}) {
  let response;
  try {
    response = await fetch(`${config.matchingServiceUrl}${path}`, {
      method,
      body,
      headers: { "X-Internal-Key": config.internalApiKey, ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    console.error(`[matching] Không kết nối được ${path}:`, err.message);
    throw new HttpError(503, "Dịch vụ AI tạm thời không khả dụng, vui lòng thử lại sau", "AI_UNAVAILABLE");
  }

  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;

  if ([400, 404, 422].includes(response.status) && typeof data.detail === "string") {
    throw new HttpError(response.status === 404 ? 404 : 422, data.detail);
  }
  console.error(`[matching] ${path} trả về ${response.status}:`, data);
  throw new HttpError(502, "Dịch vụ AI gặp lỗi, vui lòng thử lại sau", "AI_ERROR");
}

const json = (payload) => ({
  body: JSON.stringify(payload),
  headers: { "Content-Type": "application/json" },
});

export const matching = {
  uploadCv(userId, file) {
    const form = new FormData();
    form.append("user_id", userId);
    form.append("file", new Blob([file.buffer], { type: file.mimetype }), file.originalname);
    return call("/cv/upload", { method: "POST", body: form, timeoutMs: 180_000 });
  },

  jobsForCv(cvId, { threshold, location, industry, limit = 10 }) {
    const params = new URLSearchParams({ threshold: String(threshold), limit: String(limit) });
    if (location) params.set("location", location);
    if (industry) params.set("industry", industry);
    return call(`/match/jobs-for-cv/${cvId}?${params}`);
  },

  candidatesForJob(jobId, { threshold, limit = 20 }) {
    const params = new URLSearchParams({ threshold: String(threshold), limit: String(limit) });
    return call(`/match/candidates-for-job/${jobId}?${params}`);
  },

  indexJob(jobId) {
    return call(`/jobs/${jobId}/index`, { method: "POST" });
  },

  extractSkills(textValue) {
    return call("/skills/extract", { method: "POST", ...json({ text: textValue }) });
  },
};

// Tạo embedding cho JD; lỗi không chặn đăng tin, dịch vụ sẽ thử lại khi cần so khớp.
export async function tryIndexJob(jobId) {
  try {
    await matching.indexJob(jobId);
    return true;
  } catch (err) {
    console.error(`[matching] Chưa tạo được embedding cho JD ${jobId}:`, err.detail || err.message);
    return false;
  }
}
