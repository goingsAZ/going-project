import { expect, test } from "@playwright/test";

test("첫 화면은 냉장고 화면이다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("refood");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("냉장고");
});
