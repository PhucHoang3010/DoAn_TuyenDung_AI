import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { matching } from "../services/matching.js";
import { bodyOf, text } from "../utils/http.js";

const router = Router();

// Danh mục kỹ năng dùng chung (form đăng tin, bộ lọc)
router.get("/", async (req, res) => {
  const { rows } = await pool.query("SELECT name, display_name, category FROM skills ORDER BY category, display_name");
  res.json(rows);
});

// Gợi ý kỹ năng từ mô tả công việc (nhà tuyển dụng)
router.post("/suggest", requireAuth, requireRole("recruiter"), async (req, res) => {
  const description = text(bodyOf(req).text, "mô tả", { required: true, max: 20_000 });
  res.json(await matching.extractSkills(description));
});

export default router;
