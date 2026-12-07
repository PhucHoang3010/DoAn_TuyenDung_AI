import { pool } from "../db.js";

// Tên hiển thị của kỹ năng (VD: "rest-api" -> "REST API"). Danh mục ít thay đổi nên cache 60 giây.
let cache = null;
let cachedAt = 0;

export async function skillDisplayNames() {
  if (!cache || Date.now() - cachedAt > 60_000) {
    const { rows } = await pool.query("SELECT name, display_name FROM skills");
    cache = new Map(rows.map((r) => [r.name, r.display_name]));
    cachedAt = Date.now();
  }
  return cache;
}

export const withDisplayNames = (names, displayMap) =>
  names.map((name) => ({ name, display_name: displayMap.get(name) ?? name }));
