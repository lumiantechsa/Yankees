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
  for (const name of ["Financial Overview", "Reports and Analytics", "AI Business Assistant", "AI Receptionist", "Settings"]) {
    await expect(page.getByRole("link", { name }).first()).toBeVisible();
  }
});

test("recovers from corrupted saved data", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("yp-operations-portal", "{not valid json"));
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("enter-demo").click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByTestId("kpis")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("yp-operations-portal", JSON.stringify({ state: { enquiries: "oops" }, version: 3 })));
  await page.reload();
  // Invalid data is discarded: the session is gone, so the user signs in again to a fresh dataset.
  await page.getByTestId("enter-demo").click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByTestId("kpis")).toBeVisible();
});
