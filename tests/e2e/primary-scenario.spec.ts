import { expect, test } from "@playwright/test";
import { freshStart, watchErrors } from "./helpers";

test("Sarah Mitchell: enquiry to project, end to end", async ({ page }) => {
  const log = watchErrors(page);
  await freshStart(page);
  await page.goto("/enquiries/enq-sarah");
  await expect(page.getByTestId("enquiry-customer")).toContainText("Sarah Mitchell");

  // 1. Assess with the AI (server → OpenAI API; a local mock in this suite) — information is missing.
  await page.getByTestId("run-assessment").click();
  await expect(page.getByTestId("response-card")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("qualification-panel").getByTestId("ai-badge")).toContainText("OpenAI · mock-model");
  await expect(page.getByTestId("missing-info")).toContainText("Customer budget");

  // 2-3. Send the request and simulate the customer's reply.
  await page.getByTestId("composer-send").click();
  await page.getByTestId("simulate-reply").click();
  await expect(page.getByTestId("extracted-fields")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("info-budget")).toContainText("180");

  // 4. Reassess — now qualified.
  await page.getByTestId("run-assessment").click();
  await expect(page.getByTestId("missing-info")).toHaveCount(0, { timeout: 30_000 });
  const score = Number((await page.getByTestId("score-value").first().textContent())?.replace(/\D/g, ""));
  expect(score).toBeGreaterThanOrEqual(75);
  await page.getByTestId("approve-qualification").click();

  // 5-6. Allocation: Residential Renovations, supported by Architectural.
  await expect(page.getByTestId("primary-dept")).toContainText("Residential Renovations");
  await expect(page.getByTestId("supporting-dept")).toContainText("Architectural");
  await page.getByTestId("approve-allocation").click();

  // 7. Book the site visit.
  await page.getByTestId("book-site-visit").click();
  await page.getByTestId("apt-save").click();
  await expect(page.getByTestId("qualification-warning")).toHaveCount(0);

  // 8. Complete the site visit.
  await page.goto("/site-visits");
  await page.getByTestId("visit-row").filter({ hasText: "Sarah" }).first().click();
  await page.waitForURL("**/site-visits/*");
  await page.getByTestId("complete-visit").click();
  await page.getByTestId("ai-write-findings").click();
  await expect(page.getByTestId("visit-findings")).toHaveValue(/load-bearing/, { timeout: 30_000 });
  await page.getByTestId("confirm-complete-visit").click();

  // 9. Draft the quotation with the simulated assistant.
  await page.getByTestId("prepare-quotation").click();
  await page.waitForURL("**/quotations/new*");
  await page.getByTestId("ai-draft-quote").click();
  await expect(page.getByTestId("ai-draft-banner")).toBeVisible({ timeout: 30_000 });
  expect(await page.getByTestId("quote-line").count()).toBeGreaterThan(5);
  await expect(page.getByTestId("quote-total")).toContainText("R");
  await page.getByTestId("save-quote").click();
  await page.waitForURL(/quotations\/quo/);

  // Approval needs the Managing Director.
  await page.getByTestId("submit-approval").click();
  await page.getByTestId("switch-director").click();
  await page.getByTestId("approve-quote").click();
  await page.getByTestId("send-quote").click();
  await page.getByTestId("confirm-send-quote").click();

  // 10. Customer accepts.
  await page.getByTestId("simulate-accept").click();

  // 11. Create the project.
  await page.getByTestId("create-project").click();
  await page.waitForURL(/projects\/prj/);
  await expect(page.getByTestId("project-name")).toContainText("Kitchen");

  // Data persists across a reload.
  await page.reload();
  await expect(page.getByTestId("project-name")).toContainText("Kitchen");
  log.expectClean();
});
