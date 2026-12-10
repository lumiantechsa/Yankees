import { expect, test } from "@playwright/test";
import { freshStart } from "./helpers";

test("dashboard and enquiry detail are usable on a phone", async ({ page }) => {
  await freshStart(page);
  await expect(page.locator("main h1").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.goto("/enquiries/enq-sarah");
  await expect(page.getByTestId("enquiry-customer")).toContainText("Sarah Mitchell");
});
