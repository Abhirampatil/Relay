import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";

const baseURL = "http://127.0.0.1:8190";
export default defineConfig({
  testDir: "test",
  testMatch: "**/*.spec.js",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL,
    viewport: { width: 1440, height: 980 },
    launchOptions: process.env.CHROMIUM
      ? { executablePath: process.env.CHROMIUM }
      : {},
  },
  webServer: {
    command: "node server/index.js",
    url: baseURL + "/api/health",
    reuseExistingServer: false,
    env: {
      PORT: "8190",
      HOST: "127.0.0.1",
      MONGODB_URI:
        "mongodb://127.0.0.1:27017/relay_browser_" +
        randomUUID().replaceAll("-", ""),
      RELAY_PASSWORD: "",
      SEED_DEMO: "true",
      SECURE_COOKIE: "false",
    },
  },
});
