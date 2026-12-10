import { expect, type Page } from "@playwright/test";

/** Start from a clean demonstration dataset and sign in through the demo entry. */
export async function freshStart(page: Page, role?: "director" | "admin" | "pm" | "team") {
  await page.goto("/login");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  if (role) await page.getByTestId("login-role").selectOption(role);
  if (role) await expect(page.getByTestId("login-role")).toHaveValue(role);
  await page.getByTestId("enter-demo").click();
  await page.waitForURL("**/dashboard");
}

/** Collect console errors and uncaught exceptions for the page. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return {
    errors,
    expectClean: () => expect(errors, errors.join("\n")).toEqual([]),
  };
}
