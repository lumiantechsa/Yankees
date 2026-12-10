import { expect, test } from "@playwright/test";
import { freshStart } from "./helpers";

test("team member cannot open finance and has a reduced navigation", async ({ page }) => {
  await freshStart(page, "team");
  await expect(page.getByRole("link", { name: "Financial Overview" })).toHaveCount(0);
  await page.goto("/finance");
  await expect(page.getByText(/not available to the Team Member role/)).toBeVisible();
});

test("director sees every module", async ({ page }) => {
  await freshStart(page, "director");
  for (const name of ["Financial Overview", "Automation Centre", "Settings", "Integrations"]) {
    await expect(page.getByRole("link", { name }).first()).toBeVisible();
  }
});
