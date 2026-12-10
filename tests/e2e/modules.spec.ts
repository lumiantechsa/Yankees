import { expect, test } from "@playwright/test";
import { freshStart, watchErrors } from "./helpers";

const ROUTES = [
  "/dashboard", "/notifications", "/enquiries", "/qualification", "/pipeline", "/customers", "/communications",
  "/site-visits", "/calendar", "/quotations", "/projects", "/tasks", "/team", "/finance", "/reports",
  "/assistant", "/receptionist", "/settings",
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

test("technical pages are not part of the client portal", async ({ page }) => {
  await freshStart(page, "director");
  const nav = page.locator("aside");
  await expect(nav.getByRole("link", { name: "Dashboard" }).first()).toBeVisible();
  for (const name of [/Automation/, /Integrations/, /Workflow/]) await expect(nav.getByRole("link", { name })).toHaveCount(0);
  for (const path of ["/automations", "/integrations", "/automations/anything"]) {
    await page.goto(path);
    await page.waitForURL("**/dashboard");
  }
  await page.goto("/settings");
  await expect(page.getByRole("tablist").first()).not.toContainText(/Automation|Integration|API/);
  await page.getByRole("tab", { name: "Users & permissions" }).click();
  await expect(page.locator("main")).not.toContainText(/automations|integrations/i);
});

test("background automations still run inside the business modules", async ({ page }) => {
  await freshStart(page, "admin");
  await page.getByTestId("demo-mode-button").click();
  await page.getByTestId("demo-next").click();
  await page.getByTestId("demo-receive-sarah").click();
  await page.goto("/enquiries/enq-sarah");
  await page.getByRole("tab", { name: /Activity/ }).click();
  await expect(page.getByText("Automation: acknowledgement prepared (simulated)").first()).toBeVisible();
  await page.goto("/notifications");
  await expect(page.locator("main")).toContainText("Sarah Mitchell");
});

test("demo mode: next, previous, all steps and reset", async ({ page }) => {
  const log = watchErrors(page);
  await freshStart(page, "director");
  await page.getByTestId("demo-mode-button").click();
  const title = page.getByTestId("demo-step-title");
  const panel = page.getByTestId("demo-panel");
  await expect(title).toHaveText("Business dashboard");
  const seen: string[] = [];
  for (let i = 1; i <= 16; i++) {
    await expect(panel).toContainText(`${i} / 16`);
    seen.push((await title.textContent()) ?? "");
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/not available to the|could not be found/);
    if (i === 2) await page.getByTestId("demo-receive-sarah").click();
    if (i < 16) await page.getByTestId("demo-next").click();
  }
  expect(seen.at(-1)).toBe("AI receptionist");
  expect(seen.join(" ")).not.toMatch(/automation|integration|workflow/i);
  await expect(page).toHaveURL(/\/receptionist/);
  await page.getByTestId("demo-prev").click();
  await expect(panel).toContainText("15 / 16");
  await page.getByRole("button", { name: "All steps" }).click();
  await page.getByRole("menuitem", { name: /Run AI qualification/ }).click();
  await expect(title).toHaveText("Run AI qualification");
  await expect(page).toHaveURL(/\/enquiries\/enq-sarah/);
  await page.getByTestId("demo-reset").click();
  await expect(title).toHaveText("Business dashboard");
  await expect(page).toHaveURL(/\/dashboard/);
  log.expectClean();
});
