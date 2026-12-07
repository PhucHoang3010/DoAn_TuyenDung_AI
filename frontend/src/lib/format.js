const dateFormatter = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

export function formatDate(value) {
  if (!value) return "";
  return dateFormatter.format(new Date(value));
}

export function timeAgo(value) {
  if (!value) return "";
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "vừa xong";
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.floor(minutes)} phút trước`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.floor(hours)} giờ trước`;
  const days = hours / 24;
  if (days < 30) return `${Math.floor(days)} ngày trước`;
  return formatDate(value);
}

const millions = (value) => {
  const m = value / 1_000_000;
  return Number.isInteger(m) ? String(m) : m.toFixed(1).replace(".", ",");
};

export function formatSalary(min, max) {
  if (min == null && max == null) return "Thoả thuận";
  if (min != null && max != null) return `${millions(min)} – ${millions(max)} triệu`;
  if (min != null) return `Từ ${millions(min)} triệu`;
  return `Đến ${millions(max)} triệu`;
}

export const compactNumber = (value) =>
  new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 }).format(value ?? 0);

export const APPLICATION_STATUS = {
  pending: { label: "Chờ xử lý", tone: "slate" },
  reviewed: { label: "Đã xem", tone: "blue" },
  accepted: { label: "Phù hợp", tone: "green" },
  rejected: { label: "Chưa phù hợp", tone: "red" },
};

export const JOB_STATUS = {
  open: { label: "Đang tuyển", tone: "green" },
  closed: { label: "Đã đóng", tone: "slate" },
  rejected: { label: "Bị từ chối", tone: "red" },
};

export const ROLE_LABEL = {
  candidate: "Ứng viên",
  recruiter: "Nhà tuyển dụng",
};

export const CRITERIA_LABELS = {
  completeness: "Độ đầy đủ",
  clarity: "Bằng chứng & diễn đạt",
  keyword_density: "Kỹ năng nhận diện",
  ats_format: "Cấu trúc văn bản (ATS)",
  consistency: "Mốc thời gian & số liệu",
};

export const CRITERIA_HINTS = {
  completeness: "Có đủ các mục liên hệ, tóm tắt, kinh nghiệm, học vấn, kỹ năng, dự án.",
  clarity: "Dùng động từ hành động, gạch đầu dòng và số liệu kết quả cụ thể.",
  keyword_density: "Số kỹ năng trong danh mục được nhận diện trong CV.",
  ats_format: "Tiêu đề mục rõ ràng, dòng văn bản gọn để hệ thống ATS đọc được.",
  consistency: "Có mốc thời gian rõ ràng và số liệu chứng minh.",
};

// Mức điểm chất lượng CV (0-100)
export function scoreLevel(percent) {
  if (percent >= 75) return { label: "Tốt", tone: "good" };
  if (percent >= 55) return { label: "Khá", tone: "fair" };
  return { label: "Cần cải thiện", tone: "low" };
}

// Mức độ phù hợp giữa CV và tin (khác với điểm chất lượng CV: không gắn nhãn "cần cải thiện")
export function matchLevel(percent) {
  if (percent >= 75) return { label: "Rất phù hợp", tone: "good" };
  if (percent >= 55) return { label: "Phù hợp", tone: "fair" };
  return { label: "Phù hợp một phần", tone: "low" };
}

export const EMPLOYMENT_TYPES = ["Toàn thời gian", "Bán thời gian", "Thực tập", "Remote", "Hybrid"];
