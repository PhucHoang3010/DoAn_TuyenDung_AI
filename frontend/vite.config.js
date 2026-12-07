import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Khi chạy dev, mọi request /api/* được chuyển tới backend Node (cổng 8002),
// nên trình duyệt chỉ nói chuyện với 1 origin, không cần cấu hình CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:8002",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET || "http://localhost:8002",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
