import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3456",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "off",
  },
  webServer: {
    command: "npm run start -- --port 3456",
    url: "http://localhost:3456/api/health",
    reuseExistingServer: true,
    timeout: 30_000,
    env: {
      DATABASE_URL: "file:./dev.db",
      APP_SECRET: process.env.APP_SECRET ?? "dev-app-secret-32-chars-minimum-please-change-me",
      FACEBOOK_APP_ID: process.env.FACEBOOK_APP_ID ?? "dev_app_id",
      FACEBOOK_APP_SECRET: process.env.FACEBOOK_APP_SECRET ?? "dev_app_secret",
      PAYOS_CLIENT_ID: "dev",
      PAYOS_API_KEY: "dev",
      PAYOS_CHECKSUM_KEY: "dev-checksum-key-32-chars-minimum",
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
