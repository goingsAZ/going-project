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
  // 데이터는 계정에 저장되므로 매번 새 계정으로 시작한다(이메일 확인은 꺼져 있다).
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await page.goto("/auth/sign-up?next=/");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호", { exact: true }).fill("e2e-password-1");
  await page.getByLabel("비밀번호 확인").fill("e2e-password-1");
  await page.getByRole("button", { name: /가입/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("냉장고");

  await register(page, "두부", isoInDays(1));
  await register(page, "대파", isoInDays(5));

  await page.goto("/settings");
  await page.getByLabel("새 식구 이름").fill("둘째");
  await page.getByRole("button", { name: "추가" }).click();
  await expect(page.getByRole("list", { name: "식구 목록" })).toContainText("둘째");

  await page.goto("/recommend");
  const tofu = page.getByRole("article", { name: "간장 두부조림" });
  await expect(tofu).toBeVisible();
  await tofu.getByRole("link", { name: "이걸로 식사 기록" }).click();

  await expect(page.getByRole("heading", { name: "간장 두부조림 기록" })).toBeVisible();
  await page.getByLabel("코멘트").fill("아이들이 잘 먹었다");
  await page
    .getByRole("group", { name: "둘째 반응" })
    .getByRole("button", { name: "잘 먹음" })
    .click();
  await page.getByRole("checkbox", { name: "두부" }).check();
  await page.getByRole("button", { name: "기록 저장" }).click();

  await expect(page).toHaveURL(/\/calendar\?date=/);
  const meal = page.getByRole("article", { name: "간장 두부조림" });
  await expect(meal).toContainText("아이들이 잘 먹었다");
  await expect(meal).toContainText("둘째");

  await page.reload();
  await expect(page.getByRole("article", { name: "간장 두부조림" })).toBeVisible();

  await page.goto("/shopping");
  await expect(page.getByRole("list", { name: "장보기 목록" })).toContainText("두부");

  await page.goto("/");
  await expect(page.locator("[data-name]")).toHaveCount(1);
  await expect(page.locator('[data-name="대파"]')).toBeVisible();

  // 같은 계정으로 다른 기기(새 브라우저 컨텍스트)에서 로그인해도 이어진다.
  const other = await page.context().browser()!.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto("/auth/login?next=/");
  await otherPage.getByLabel("이메일").fill(email);
  await otherPage.getByLabel("비밀번호").fill("e2e-password-1");
  await otherPage.getByRole("button", { name: /로그인/ }).last().click();
  await expect(otherPage.locator('[data-name="대파"]')).toBeVisible();
  await otherPage.goto("/calendar");
  await expect(otherPage.getByRole("article", { name: "간장 두부조림" })).toBeVisible();
  await other.close();
});

test("로그인하지 않고 열면 원래 가려던 주소를 달고 로그인 화면으로 간다", async ({
  page,
}) => {
  await page.goto("/shopping");
  await expect(page).toHaveURL(/\/auth\/login\?next=%2Fshopping/);
});
