import express from "express";
import cors from "cors";
import helmet from "helmet";
import multer from "multer";
import { config } from "./config.js";
import { HttpError } from "./utils/http.js";

import authRoutes from "./routes/auth.js";
import jobRoutes from "./routes/jobs.js";
import skillRoutes from "./routes/skills.js";
import candidateRoutes from "./routes/candidate.js";
import recruiterRoutes from "./routes/recruiter.js";

// Express 5: lỗi ném ra trong route async được tự động chuyển tới error handler bên dưới.
// (Bản cũ dùng Express 4 -> lỗi trong hàm async làm SẬP cả process Node.)
export const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/auth", authRoutes);
app.use("/jobs", jobRoutes);
app.use("/skills", skillRoutes);
app.use("/candidate", candidateRoutes);
app.use("/recruiter", recruiterRoutes);
app.use((req, res) => {
  res.status(404).json({ detail: "Không tìm thấy API" });
});

// Xử lý lỗi tập trung — không để lộ stack trace/lỗi SQL ra response
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ detail: err.detail, code: err.code });
  }
  if (err instanceof multer.MulterError) {
    const detail = err.code === "LIMIT_FILE_SIZE" ? "File vượt quá 5MB" : "File tải lên không hợp lệ";
    return res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ detail });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ detail: "Dữ liệu JSON không hợp lệ" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ detail: "Dữ liệu gửi lên quá lớn" });
  }
  // Lỗi PostgreSQL thường gặp do dữ liệu đầu vào
  if (err.code === "22P02") return res.status(400).json({ detail: "Dữ liệu không hợp lệ" });
  if (err.code === "23505") return res.status(409).json({ detail: "Dữ liệu đã tồn tại" });
  if (err.code === "23503") return res.status(400).json({ detail: "Dữ liệu liên quan không tồn tại" });
  if (err.code === "23514") return res.status(400).json({ detail: "Dữ liệu vi phạm ràng buộc hợp lệ" });

  console.error(err);
  res.status(500).json({ detail: "Lỗi hệ thống, vui lòng thử lại sau" });
});
