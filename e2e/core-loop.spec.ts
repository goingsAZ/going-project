import { expect, test, type Page } from "@playwright/test";

function isoInDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

async function register(page: Page, name: string, expiresOn: string) {
  await page.getByLabel("재료 이름").fill(name);
  await page.getByLabel("유통기한").click();
  await page.getByLabel("유통기한").fill(expiresOn);
  await page.getByRole("button", { name: "등록" }).click();
  await expect(page.locator(`[data-name="${name}"]`).first()).toBeVisible();
}

test("재료 등록부터 추천, 기록, 장보기까지 한 바퀴 돌고 다시 열어도 남는다", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await register(page, "두부", isoInDays(1));
  await register(page, "대파", isoInDays(5));

  await page.goto("/recommend");
  const tofu = page.getByRole("article", { name: "간장 두부조림" });
  await expect(tofu).toBeVisible();
  await tofu.getByRole("link", { name: "이걸로 식사 기록" }).click();

  await expect(page.getByRole("heading", { name: "간장 두부조림 기록" })).toBeVisible();
  await page.getByLabel("코멘트").fill("아이들이 잘 먹었다");
  await page
    .getByRole("group", { name: "희 반응" })
    .getByRole("button", { name: "잘 먹음" })
    .click();
  await page.getByRole("checkbox", { name: "두부" }).check();
  await page.getByRole("button", { name: "기록 저장" }).click();

  await expect(page).toHaveURL(/\/calendar\?date=/);
  const meal = page.getByRole("article", { name: "간장 두부조림" });
  await expect(meal).toContainText("아이들이 잘 먹었다");
  await expect(meal).toContainText("희");

  await page.reload();
  await expect(page.getByRole("article", { name: "간장 두부조림" })).toBeVisible();

  await page.goto("/shopping");
  await expect(page.getByRole("list", { name: "장보기 목록" })).toContainText("두부");

  await page.goto("/");
  await expect(page.locator("[data-name]")).toHaveCount(1);
  await expect(page.locator('[data-name="대파"]')).toBeVisible();
});
