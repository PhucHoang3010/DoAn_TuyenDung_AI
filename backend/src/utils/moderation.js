// Gắn cờ dấu hiệu phân biệt đối xử để nhà tuyển dụng tự rà soát trước khi đăng.
// Chỉ cảnh báo, không tự từ chối tin.
//
// Bản cũ so chuỗi con "nam từ" nên câu "hoạt động tại Việt Nam từ 2015" bị gắn cờ nhầm.
// Bản mới dùng mẫu có ngữ cảnh + ranh giới chữ Unicode (\p{L}), vì \b của JS
// không hiểu chữ có dấu tiếng Việt.
const L = "\\p{L}";
const rule = (reason, pattern) => ({ reason, re: new RegExp(pattern, "iu") });

const RULES = [
  rule(
    "Yêu cầu/ưu tiên giới tính",
    `(?<!${L})(?:chỉ tuyển|chỉ nhận|ưu tiên|yêu cầu|tuyển)\\s+(?:nam|nữ)(?!${L})` +
      `(?!\\s*(?:\\/|,|và|hoặc|hay)\\s*(?:nam|nữ)(?!${L}))`
  ),
  rule(
    "Giới hạn độ tuổi",
    `(?<!${L})(?:dưới|trên|không quá|tối đa|từ)\\s*\\d{2}\\s*(?:(?:-|–|đến)\\s*\\d{2}\\s*)?tuổi(?!${L})`
  ),
  rule("Giới hạn độ tuổi", `(?<!${L})độ tuổi(?!${L})`),
  rule("Yêu cầu ngoại hình", `(?<!${L})(?:ngoại hình|chiều cao|cân nặng)(?!${L})`),
  rule("Yêu cầu tình trạng hôn nhân", `(?<!${L})(?:chưa lập gia đình|độc thân|chưa kết hôn)(?!${L})`),
  rule("Phân biệt vùng miền", `(?<!${L})(?:không tuyển|chỉ tuyển)\\s+người\\s+(?:miền|tỉnh|quê)(?!${L})`),
];

export function moderationFlags(...texts) {
  const content = texts.filter(Boolean).join("\n").normalize("NFC");
  const reasons = [];
  for (const { reason, re } of RULES) {
    const match = content.match(re);
    if (match && !reasons.some((r) => r.reason === reason)) {
      reasons.push({ reason, excerpt: match[0] });
    }
  }
  return reasons;
}
