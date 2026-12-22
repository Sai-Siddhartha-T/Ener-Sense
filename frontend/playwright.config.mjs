import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 150000,
  expect: { timeout: 18000 },
  use: {
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3000",
    channel: process.env.CHROME_CHANNEL || "chrome",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
});
