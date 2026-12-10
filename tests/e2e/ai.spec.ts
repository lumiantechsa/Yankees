import { expect, test } from "@playwright/test";
import { freshStart, watchErrors } from "./helpers";

const KEY = "e2e-test-key";

test("the OpenAI key is never sent to the browser", async ({ page, request }) => {
  const bodies: string[] = [];
  page.on("response", async (r) => {
    const type = r.headers()["content-type"] ?? "";
    if (/javascript|json|html|css/.test(type)) bodies.push(await r.text().catch(() => ""));
  });
  await freshStart(page, "director");
  for (const path of ["/dashboard", "/assistant", "/integrations", "/receptionist", "/settings"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  const status = await request.get("/api/ai/status?check=1");
  bodies.push(await status.text());
  expect(bodies.length).toBeGreaterThan(5);
  for (const b of bodies) expect(b).not.toContain(KEY);
});

test("integrations shows the live OpenAI connection", async ({ page }) => {
  await freshStart(page, "director");
  await page.goto("/integrations");
  const card = page.getByTestId("ai-connection-card");
  await expect(card).toContainText("Configured");
  await expect(card).toContainText("mock-model");
  await card.getByTestId("ai-test-connection").click();
  await expect(card.getByTestId("ai-check-result")).toContainText("Connected to OpenAI");
});

test("composer drafts a customer message with AI", async ({ page }) => {
  const log = watchErrors(page);
  await freshStart(page);
  await page.goto("/enquiries/enq-michael");
  await page.getByTestId("run-assessment").click();
  await expect(page.getByTestId("response-card")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("composer-body").fill("");
  await page.getByTestId("ai-draft").click();
  await page.getByTestId("ai-draft-suggest").click();
  await expect(page.getByTestId("composer-body")).toHaveValue(/Mock AI message/, { timeout: 30_000 });
  log.expectClean();
});

test("qualification page assesses enquiries in bulk", async ({ page }) => {
  await freshStart(page, "director");
  await page.goto("/qualification");
  const btn = page.getByTestId("assess-all");
  await expect(btn).toBeEnabled();
  await btn.click();
  await expect(page.getByText(/enquiries assessed by OpenAI/)).toBeVisible({ timeout: 60_000 });
});

test("the server rejects cross-origin AI requests", async ({ request }) => {
  const res = await request.post("/api/ai/extract", { data: { text: "hi" }, headers: { origin: "https://attacker.example" } });
  expect(res.status()).toBe(403);
});
