import { expect, test } from "@playwright/test";
import { freshStart, watchErrors } from "./helpers";

const ROUTES = [
  "/dashboard", "/notifications", "/enquiries", "/qualification", "/pipeline", "/customers", "/communications",
  "/site-visits", "/calendar", "/quotations", "/projects", "/tasks", "/team", "/finance", "/reports",
  "/assistant", "/automations", "/receptionist", "/integrations", "/settings",
];

test("every module renders without console errors", async ({ page }) => {
  const log = watchErrors(page);
  await freshStart(page, "director");
  for (const r of ROUTES) {
    await page.goto(r);
    await expect(page.locator("main h1").first()).toBeVisible();
  }
  log.expectClean();
});

test("assistant answers a suggested question with linked records", async ({ page }) => {
  await freshStart(page, "director");
  await page.goto("/assistant");
  await page.getByTestId("suggested-question").first().click();
  const answer = page.getByTestId("assistant-answer").first();
  await expect(answer).toContainText("Sarah Mitchell", { timeout: 30_000 });
  // Only links to records that exist are shown.
  await expect(answer.locator('a[href="/enquiries/enq-sarah"]')).toBeVisible();
  await expect(answer.locator('a[href*="does-not-exist"]')).toHaveCount(0);
});

test("receptionist call creates a telephone enquiry", async ({ page }) => {
  await freshStart(page, "director");
  await page.goto("/receptionist");
  await page.getByTestId("simulate-call").click();
  await expect(page.getByTestId("call-transcript")).toContainText("Yankees Projects", { timeout: 30_000 });
  await page.getByTestId("save-call").click({ timeout: 60_000 });
  await page.getByTestId("call-enquiry-link").click();
  await page.waitForURL("**/enquiries/*");
  await expect(page.getByTestId("enquiry-detail")).toBeVisible();
});

test("pipeline moves a lead by dragging between stages", async ({ page }) => {
  await freshStart(page, "director");
  await page.goto("/pipeline");
  const source = page.getByTestId("column-New enquiry");
  const target = page.getByTestId("column-Under review");
  const card = source.getByTestId("lead-card").first();
  const name = (await card.locator("p").first().textContent())?.trim() ?? "";
  const before = await target.getByTestId("lead-card").count();
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height / 2, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + 120, { steps: 12 });
  await page.mouse.up();
  await expect(target.getByTestId("lead-card")).toHaveCount(before + 1);
  if (name) await expect(target.getByTestId("lead-card").filter({ hasText: name }).first()).toBeVisible();
});

test("demo mode walks forward through its steps", async ({ page }) => {
  await freshStart(page, "director");
  await page.getByTestId("demo-mode-button").click();
  const title = page.getByTestId("demo-step-title");
  await expect(title).toBeVisible();
  const first = await title.textContent();
  await page.getByTestId("demo-next").click();
  await expect(title).not.toHaveText(first ?? "");
});
