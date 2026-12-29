import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { RecommendScreen } from "@/components/refood/recommend-screen";
import { addIngredient, type MealRecord } from "@/lib/refood/state";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

// 이 파일은 내장 레시피의 추천 규칙을 확인한다. 식품안전나라 스냅샷은 비워 둔다.
vi.mock("@/lib/refood/mfds-recipes", () => ({ MFDS_RECIPES: [] }));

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

function recommendations() {
  const list = screen.getByRole("list", { name: "추천 메뉴" });
  return within(list).getAllByRole("article");
}

function titles() {
  return recommendations().map(
    (card) => within(card).getByRole("heading", { level: 3 }).textContent
  );
}

describe("메뉴 추천", () => {
  test("필요한 재료가 모두 재고에 있는 레시피만 나오고 기본양념은 따지지 않는다", async () => {
    // 계란찜: 계란, 대파 + 기본양념(소금, 참기름)
    // 계란말이: 계란, 대파, 당근 → 당근이 없으므로 나오지 않는다
    await stock(["계란", "2026-12-25"], ["대파", "2026-12-26"]);

    render(<RecommendScreen />);

    expect(titles()).toEqual(["계란찜"]);
  });

  test("유통기한이 가장 임박한 재료를 쓰는 레시피가 위에 나온다", async () => {
    await stock(
      ["계란", "2026-12-25"],
      ["대파", "2026-12-26"],
      ["두부", "2026-12-18"]
    );

    render(<RecommendScreen />);

    // 간장 두부조림은 두부(12/18), 계란찜은 계란(12/25)이 가장 임박하다.
    expect(titles()).toEqual(["간장 두부조림", "계란찜"]);
  });

  test("각 추천에는 요리 이름, 필요한 재료, 조리 순서가 보인다", async () => {
    await stock(["계란", "2026-12-25"], ["대파", "2026-12-26"]);

    render(<RecommendScreen />);

    const [card] = recommendations();
    expect(within(card).getByRole("heading", { name: "계란찜" })).toBeInTheDocument();
    const ingredients = within(card).getByRole("list", { name: "필요한 재료" });
    expect(ingredients).toHaveTextContent("계란");
    expect(ingredients).toHaveTextContent("대파");
    expect(ingredients).toHaveTextContent("소금");
    const steps = within(within(card).getByRole("list", { name: "조리 순서" }))
      .getAllByRole("listitem");
    expect(steps[0]).toHaveTextContent("계란 3개에 물 150ml");
  });

  test("매운 레시피에는 맵다는 표시가 붙는다", async () => {
    // 김치볶음밥(매움): 김치, 계란, 대파 / 계란찜(안 매움): 계란, 대파
    await stock(["김치", "2026-12-20"], ["계란", "2026-12-25"], ["대파", "2026-12-26"]);

    render(<RecommendScreen />);

    const [kimchi, egg] = recommendations();
    expect(within(kimchi).getByRole("heading", { level: 3 })).toHaveTextContent("김치볶음밥");
    expect(within(kimchi).getByText("매워요")).toBeInTheDocument();
    expect(within(egg).queryByText("매워요")).not.toBeInTheDocument();
  });

  test("이전에 기록한 레시피에는 지난 기록의 식구별 반응이 함께 보인다", async () => {
    await stock(["계란", "2026-12-25"], ["대파", "2026-12-26"], ["두부", "2026-12-18"]);
    const older: MealRecord = {
      id: "m1",
      date: "2026-12-01",
      recipeId: "steamed-egg",
      recipeName: "계란찜",
      comment: "",
      reactions: { 인: "disliked", 형: "none", 희: "none", 하: "none" },
      usedUp: [],
    };
    const latest: MealRecord = {
      ...older,
      id: "m2",
      date: "2026-12-10",
      reactions: { 인: "liked", 형: "none", 희: "liked", 하: "disliked" },
    };
    await updateRefood((state) => ({ ...state, meals: [latest, older] }));

    render(<RecommendScreen />);

    const [tofu, egg] = recommendations();
    const past = within(egg).getByRole("group", { name: "지난 반응" });
    expect(past).toHaveTextContent("12월 10일");
    // 식구를 정하기 전의 반응은 가족1~가족4로 이어진다(인, 형, 희, 하 순).
    expect(past).toHaveTextContent("잘 먹음가족1, 가족3");
    expect(past).toHaveTextContent("싫어함가족4");
    expect(past).not.toHaveTextContent("가족2");
    expect(
      within(tofu).queryByRole("group", { name: "지난 반응" })
    ).not.toBeInTheDocument();
  });

  test("만들 수 있는 레시피가 없으면 비어 있다는 사실과 재료 등록으로 가는 길을 보여 준다", async () => {
    await stock(["참외피클", "2026-12-25"]);

    render(<RecommendScreen />);

    expect(
      screen.queryByRole("list", { name: "추천 메뉴" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("지금 재료로 만들 수 있는 메뉴가 없어요")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "재료 등록하러 가기" })).toHaveAttribute(
      "href",
      "/"
    );
  });
});
