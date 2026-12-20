import { describe, expect, test } from "vitest";

import { recommend } from "@/lib/refood/recommend";
import type { Recipe } from "@/lib/refood/recipes";
import { addIngredient, emptyState, type RefoodState } from "@/lib/refood/state";

const TODAY = "2026-12-17";

function stocked(...items: [name: string, expiresOn: string][]): RefoodState {
  return items.reduce(
    (state, [name, expiresOn]) => addIngredient(state, { name, expiresOn }, TODAY),
    emptyState()
  );
}

function recipe(
  id: string,
  name: string,
  ingredients: string[],
  source?: "mfds"
): Recipe {
  return {
    id,
    name,
    ...(source ? { source } : {}),
    ingredients: [...ingredients.map((item) => ({ name: item })), { name: "소금", basic: true }],
    steps: ["만든다."],
  };
}

const names = (state: RefoodState, recipes: Recipe[]) =>
  recommend(state, recipes).map((item) => item.recipe.name);

describe("DB 레시피 추천", () => {
  test("기본양념 외 재료가 모두 재고에 있는 DB 레시피는 나오고 하나라도 없으면 나오지 않는다", () => {
    const state = stocked(["두부", "2026-12-25"], ["대파", "2026-12-25"]);
    const recipes = [
      recipe("mfds-1", "두부파전", ["두부", "대파"], "mfds"),
      recipe("mfds-2", "두부감자전", ["두부", "감자"], "mfds"),
    ];

    expect(names(state, recipes)).toEqual(["두부파전"]);
  });
});

describe("같은 임박일 안의 정렬", () => {
  const sameDay = "2026-12-20";

  test("유통기한이 더 임박한 재료를 쓰는 레시피가 재료 수와 관계없이 먼저 나온다", () => {
    const state = stocked(["두부", "2026-12-18"], ["감자", sameDay], ["양파", sameDay]);
    const recipes = [
      recipe("a", "감자양파볶음", ["감자", "양파"]),
      recipe("b", "두부구이", ["두부"]),
    ];

    expect(names(state, recipes)).toEqual(["두부구이", "감자양파볶음"]);
  });

  test("임박일이 같으면 재고 재료를 더 많이 쓰는 레시피가 먼저 나온다", () => {
    const state = stocked(["두부", sameDay], ["대파", sameDay], ["양파", sameDay]);
    const recipes = [
      recipe("a", "가두부구이", ["두부"]),
      recipe("b", "나두부대파양파전", ["두부", "대파", "양파"]),
      recipe("c", "다두부대파국", ["두부", "대파"]),
    ];

    expect(names(state, recipes)).toEqual([
      "나두부대파양파전",
      "다두부대파국",
      "가두부구이",
    ]);
  });

  test("재료 수까지 같으면 DB가 아닌 레시피가 DB 레시피보다 먼저 나온다", () => {
    const state = stocked(["두부", sameDay]);
    const recipes = [
      recipe("mfds-1", "가두부조림", ["두부"], "mfds"),
      recipe("builtin", "나두부구이", ["두부"]),
    ];

    expect(names(state, recipes)).toEqual(["나두부구이", "가두부조림"]);
  });

  test("그것도 같으면 이름순으로 나온다", () => {
    const state = stocked(["두부", sameDay]);
    const recipes = [
      recipe("mfds-2", "두부전", ["두부"], "mfds"),
      recipe("mfds-1", "두부구이", ["두부"], "mfds"),
    ];

    expect(names(state, recipes)).toEqual(["두부구이", "두부전"]);
  });
});
