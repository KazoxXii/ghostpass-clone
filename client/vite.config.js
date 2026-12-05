import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const API = "http://localhost:4000";

// Tout ce qui commence par /api est envoyé à l'API, le reste est la SPA
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: API,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
