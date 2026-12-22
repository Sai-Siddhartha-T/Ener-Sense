import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const proxy = {
  "/api": { target: process.env.API_PROXY || "http://127.0.0.1:8000" },
};
export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true, proxy },
  preview: { port: 3000, proxy },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.jsx"],
    setupFiles: ["./src/setupTests.js"],
  },
});
