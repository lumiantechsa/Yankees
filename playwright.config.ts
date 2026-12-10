import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for the Operations Portal.
 *
 * By default the suite builds and starts the production server on port 3200,
 * pointed at a local mock of the OpenAI Responses API (tests/e2e/mock-openai.mjs)
 * so AI features run through the real server route without network access or cost.
 * Set E2E_BASE_URL to test an already running instance instead; that instance must
 * be started with OPENAI_BASE_URL=http://127.0.0.1:3299/v1 and OPENAI_API_KEY=e2e-test-key
 * (and the mock running) for the AI tests to pass.
 */
const PORT = 3200;
const MOCK_PORT = 3299;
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
  webServer: [
    {
      command: `node tests/e2e/mock-openai.mjs ${MOCK_PORT}`,
      url: `http://127.0.0.1:${MOCK_PORT}/__calls`,
      reuseExistingServer: true,
      timeout: 20_000,
    },
    ...(external
      ? []
      : [
          {
            command: `npm run build && npx next start -p ${PORT}`,
            url: `${baseURL}/login`,
            timeout: 240_000,
            reuseExistingServer: true,
            env: { OPENAI_API_KEY: "e2e-test-key", OPENAI_BASE_URL: `http://127.0.0.1:${MOCK_PORT}/v1`, OPENAI_MODEL: "mock-model" },
          },
        ]),
  ],
});
