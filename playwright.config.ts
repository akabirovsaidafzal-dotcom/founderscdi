import { defineConfig, devices } from "@playwright/test";

/*
 * End-to-end tests for the sign-in / register page.
 * Runs against a local dev server (embedded PGlite DB, nothing production is touched):
 *   npm run test:e2e            # starts `next dev` on :3100, or reuses one already running
 *   E2E_BASE_URL=... npm run test:e2e
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL, channel: "chromium", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "iphone-se", use: { ...devices["iPhone SE"], browserName: "chromium" } },
    { name: "android-small", use: { ...devices["Galaxy S8"], viewport: { width: 360, height: 640 } } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev -- --port 3100", url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
