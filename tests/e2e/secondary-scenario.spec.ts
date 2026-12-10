import { expect, test } from "@playwright/test";
import { freshStart } from "./helpers";

test.describe("Michael Adams: booking an under-qualified enquiry", () => {
  test.beforeEach(async ({ page }) => {
    await freshStart(page);
    await page.goto("/enquiries/enq-michael");
    await expect(page.getByTestId("enquiry-customer")).toContainText("Michael Adams");
    await page.getByTestId("book-site-visit").click();
    // Michael has no project manager yet — assign one for the visit.
    await page.getByTestId("apt-employee").first().click();
    await page.getByTestId("apt-save").click();
    await expect(page.getByTestId("qualification-warning")).toBeVisible();
  });

  test("offers request info, tentative and override", async ({ page }) => {
    await expect(page.getByTestId("warning-request-info")).toBeVisible();
    await expect(page.getByTestId("warning-tentative")).toBeVisible();
    await expect(page.getByTestId("warning-override")).toBeDisabled();
  });

  test("save as tentative", async ({ page }) => {
    await page.getByTestId("warning-tentative").click();
    await expect(page.getByText("Saved as tentative appointment")).toBeVisible();
  });

  test("override requires a reason", async ({ page }) => {
    await page.getByTestId("override-reason").fill("Repeat customer with a confirmed budget");
    await page.getByTestId("warning-override").click();
    await expect(page.getByTestId("qualification-warning")).toHaveCount(0);
  });
});
