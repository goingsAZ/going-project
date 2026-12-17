import { expect, test } from "@playwright/test";

test("로그인하지 않고 첫 화면을 열면 로그인 화면으로 간다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/auth\/login/);
});
