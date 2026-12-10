import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: process.env.CI ? "line" : "list",
  use: {
    baseURL: "http://127.0.0.1:3123",
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "PORT=3123 node scripts/e2e-server.mjs",
    url: "http://127.0.0.1:3123/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
