import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { RecommendScreen } from "@/components/refood/recommend-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { addIngredient } from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

// 식품안전나라 스냅샷을 테스트용 열두 개 레시피로 바꾼다. 모두 두부만 있으면 만들 수 있다.
vi.mock("@/lib/refood/mfds-recipes", () => ({
  MFDS_RECIPES: Array.from({ length: 12 }, (_, index) => ({
    id: `mfds-${index + 1}`,
    name: `DB 두부요리 ${String(index + 1).padStart(2, "0")}`,
    source: "mfds",
    ingredients: [{ name: "두부" }, { name: "소금", basic: true }],
    steps: ["만든다."],
  })),
}));

const TODAY = "2026-12-17";

beforeEach(async () => {
  localStorage.clear();
  configureRefood(createFakeRepository());
  await loadRefood();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 17, 9, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

async function stock(...items: [name: string, expiresOn: string][]) {
  for (const [name, expiresOn] of items) {
    await updateRefood((state) => addIngredient(state, { name, expiresOn }, TODAY));
  }
}

const cards = () =>
  within(screen.getByRole("list", { name: "추천 메뉴" })).getAllByRole("article");

describe("식품안전나라 레시피 추천 카드", () => {
  test("DB 레시피 카드에는 출처가 보이고 내장 레시피 카드에는 보이지 않는다", async () => {
    await stock(["두부", "2026-12-20"], ["계란", "2026-12-18"], ["대파", "2026-12-26"]);

    render(<RecommendScreen />);

    const dbCard = cards().find((card) => within(card).queryByText("DB 두부요리 01"));
    const builtInCard = cards().find((card) => within(card).queryByText("계란찜"));
    expect(within(dbCard!).getByText(/식품의약품안전처 식품안전나라/)).toBeInTheDocument();
    expect(within(builtInCard!).queryByText(/식품안전나라/)).not.toBeInTheDocument();
  });

  test("DB 레시피로도 식사 기록으로 이어진다", async () => {
    await stock(["두부", "2026-12-20"]);

    render(<RecommendScreen />);

    const card = cards().find((item) => within(item).queryByText("DB 두부요리 01"))!;
    expect(within(card).getByRole("link", { name: /식사 기록/ })).toHaveAttribute(
      "href",
      "/record/mfds-1"
    );
  });

  test("추천이 열 개를 넘으면 열 개만 보이고 더 보기로 나머지를 연다", async () => {
    await stock(["두부", "2026-12-20"]);

    render(<RecommendScreen />);

    expect(cards()).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: /추천 메뉴 더 보기/ }));
    expect(cards()).toHaveLength(12);
    expect(
      screen.queryByRole("button", { name: /추천 메뉴 더 보기/ })
    ).not.toBeInTheDocument();
  });

  test("추천이 열 개 이하이면 더 보기 버튼이 없다", async () => {
    await stock(["계란", "2026-12-25"], ["대파", "2026-12-26"]);

    render(<RecommendScreen />);

    expect(screen.queryByRole("button", { name: /추천 메뉴 더 보기/ })).not.toBeInTheDocument();
  });
});
