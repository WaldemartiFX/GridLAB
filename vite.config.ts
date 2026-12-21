import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  css: { postcss: { plugins: [] } },
  plugins: [react(), tailwind()],
});
