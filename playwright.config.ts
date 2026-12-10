import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for the Operations Portal.
 *
 * By default the suite builds and starts the production server on port 3200.
 * Set E2E_BASE_URL to point the suite at an already running instance instead
 * (for example `E2E_BASE_URL=http://localhost:3000 npm run test:e2e`).
 */
const PORT = 3200;
const external = process.env.E2E_BASE_URL;
const baseURL = external ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    timezoneId: "Africa/Johannesburg",
    locale: "en-ZA",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec/ },
  ],
  webServer: external
    ? undefined
    : {
        command: `npm run build && npx next start -p ${PORT}`,
        url: `${baseURL}/login`,
        timeout: 240_000,
        reuseExistingServer: true,
      },
});
