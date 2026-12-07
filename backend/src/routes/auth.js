import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { config } from "../config.js";
import { pool, withTransaction } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { getUserSummary } from "../services/users.js";
import { HttpError, bodyOf, email as parseEmail, oneOf, text } from "../utils/http.js";

const router = Router();

// bcrypt chỉ dùng 72 byte đầu của mật khẩu
const PASSWORD_MAX_BYTES = 72;
// Hash giả để so sánh khi email không tồn tại -> thời gian phản hồi như nhau, khó dò email
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 10);
const TAX_CODE_RE = /^\d{10}(-\d{3})?$/;

const limiterOptions = {
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { detail: "Bạn thao tác quá nhiều lần, vui lòng thử lại sau ít phút" },
};
// Chống dò mật khẩu: chỉ đếm lần nhập sai mật khẩu (401).
const loginLimiter = rateLimit({
  ...limiterOptions,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 401,
});
// Chống tạo tài khoản hàng loạt
const signupLimiter = rateLimit({ ...limiterOptions, windowMs: 60 * 60 * 1000, limit: 30 });

function parsePassword(value) {
  // Kiểm tra kiểu trước: bản cũ nhận password là số -> bcrypt ném lỗi -> sập server
  if (typeof value !== "string") throw new HttpError(400, "Mật khẩu không hợp lệ");
  if (value.length < 8) throw new HttpError(400, "Mật khẩu phải từ 8 ký tự trở lên");
  if (Buffer.byteLength(value, "utf8") > PASSWORD_MAX_BYTES) {
    throw new HttpError(400, "Mật khẩu quá dài (tối đa 72 byte)");
  }
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    throw new HttpError(400, "Mật khẩu cần có cả chữ và số");
  }
  return value;
}

// UC-01: Đăng ký
router.post("/register", signupLimiter, async (req, res) => {
  const body = bodyOf(req);
  const email = parseEmail(body.email);
  const password = parsePassword(body.password);
  const role = oneOf(body.role, ["candidate", "recruiter"], "Vai trò");

  let profile;
  if (role === "candidate") {
    profile = { full_name: text(body.full_name, "họ tên", { required: true, min: 2, max: 100 }) };
  } else {
    const taxCode = text(body.tax_code, "mã số thuế", { required: true, max: 14 });
    if (!TAX_CODE_RE.test(taxCode)) {
      throw new HttpError(400, "Mã số thuế gồm 10 chữ số (hoặc 10 số + '-' + 3 số cho chi nhánh)");
    }
    profile = {
      company_name: text(body.company_name, "tên công ty", { required: true, min: 2, max: 200 }),
      tax_code: taxCode,
    };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, role, email_verified)
         VALUES ($1, $2, $3, TRUE) RETURNING id`,
        [email, passwordHash, role]
      );
      const userId = rows[0].id;
      if (role === "candidate") {
        await client.query("INSERT INTO candidate_profiles (user_id, full_name) VALUES ($1, $2)", [
          userId,
          profile.full_name,
        ]);
      } else {
        await client.query(
          "INSERT INTO recruiter_profiles (user_id, company_name, tax_code) VALUES ($1, $2, $3)",
          [userId, profile.company_name, profile.tax_code]
        );
      }
    });
  } catch (err) {
    if (err.code === "23505") throw new HttpError(409, "Email đã được đăng ký", "EMAIL_TAKEN");
    throw err;
  }

  res.status(201).json({ message: "Đăng ký thành công! Bạn có thể đăng nhập ngay." });
});

router.post("/login", loginLimiter, async (req, res) => {
  const body = bodyOf(req);
  const emailValue = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!emailValue || !password) throw new HttpError(400, "Vui lòng nhập email và mật khẩu");

  const { rows } = await pool.query(
    "SELECT id, role, password_hash, status FROM users WHERE email = $1",
    [emailValue]
  );
  const user = rows[0];
  const passwordOk = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !passwordOk) {
    throw new HttpError(401, "Email hoặc mật khẩu không đúng", "INVALID_CREDENTIALS");
  }
  if (user.status === "locked") {
    throw new HttpError(403, "Tài khoản đã bị khoá, vui lòng liên hệ bộ phận hỗ trợ", "ACCOUNT_LOCKED");
  }
  if (!["candidate", "recruiter"].includes(user.role)) {
    throw new HttpError(403, "Vai trò tài khoản không còn được hỗ trợ", "ROLE_UNSUPPORTED");
  }

  const token = jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  res.json({ token, user: await getUserSummary(user.id) });
});

router.get("/me", requireAuth, async (req, res) => {
  res.json(await getUserSummary(req.user.id));
});

router.put("/me/profile", requireAuth, async (req, res) => {
  const body = bodyOf(req);
  if (req.user.role === "candidate") {
    const phone = text(body.phone, "số điện thoại", { max: 20 });
    if (phone && !/^[+\d][\d .()-]{7,19}$/.test(phone)) throw new HttpError(400, "Số điện thoại không hợp lệ");
    await pool.query(
      `UPDATE candidate_profiles SET full_name = $2, phone = $3, headline = $4, location = $5 WHERE user_id = $1`,
      [
        req.user.id,
        text(body.full_name, "họ tên", { required: true, min: 2, max: 100 }),
        phone,
        text(body.headline, "chức danh", { max: 150 }),
        text(body.location, "địa điểm", { max: 100 }),
      ]
    );
  } else if (req.user.role === "recruiter") {
    const website = text(body.website, "website", { max: 200 });
    if (website && !/^https?:\/\/\S+$/i.test(website)) throw new HttpError(400, "Website phải bắt đầu bằng http(s)://");
    await pool.query(`UPDATE recruiter_profiles SET company_name = $2, website = $3 WHERE user_id = $1`, [
      req.user.id,
      text(body.company_name, "tên công ty", { required: true, min: 2, max: 200 }),
      website,
    ]);
  } else {
    throw new HttpError(400, "Vai trò tài khoản không được hỗ trợ");
  }
  res.json(await getUserSummary(req.user.id));
});

export default router;
