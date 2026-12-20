import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

import {
  BASIC_VOCABULARY,
  MAIN_VOCABULARY,
} from "@/lib/refood/catalog-vocabulary";
import {
  MAX_MAIN_INGREDIENTS,
  MAX_STEPS,
} from "@/lib/refood/catalog";
import { MFDS_RECIPES } from "@/lib/refood/mfds-recipes";
import {
  allRecipes,
  INGREDIENT_SUGGESTIONS,
  RECIPES,
} from "@/lib/refood/recipes";

describe("식품안전나라 레시피 스냅샷", () => {
  test("추천 후보로 쓸 레시피가 담겨 있다", () => {
    expect(MFDS_RECIPES.length).toBeGreaterThan(0);
  });

  test("모든 레시피가 초보 기준(재료 6개 이하, 조리 단계 6개 이하)을 만족한다", () => {
    for (const recipe of MFDS_RECIPES) {
      const main = recipe.ingredients.filter((item) => !item.basic);
      expect(main.length, recipe.name).toBeGreaterThanOrEqual(1);
      expect(main.length, recipe.name).toBeLessThanOrEqual(MAX_MAIN_INGREDIENTS);
      expect(recipe.steps.length, recipe.name).toBeGreaterThanOrEqual(1);
      expect(recipe.steps.length, recipe.name).toBeLessThanOrEqual(MAX_STEPS);
    }
  });

  test("조리 순서에 깨진 글자(?)가 없고 마지막 단계가 문장으로 끝난다", () => {
    for (const recipe of MFDS_RECIPES) {
      for (const step of recipe.steps) expect(step, recipe.name).not.toContain("?");
      expect(recipe.steps.at(-1), recipe.name).toMatch(/[.!다요)]$/);
    }
  });

  test("모든 레시피에 이름과 출처가 있고 식별자와 이름이 서로 다르다", () => {
    expect(new Set(MFDS_RECIPES.map((r) => r.id)).size).toBe(MFDS_RECIPES.length);
    expect(new Set(MFDS_RECIPES.map((r) => r.name)).size).toBe(MFDS_RECIPES.length);
    for (const recipe of MFDS_RECIPES) {
      expect(recipe.id).toMatch(/^mfds-\d+$/);
      expect(recipe.name.trim()).not.toBe("");
      expect(recipe.source).toBe("mfds");
    }
  });

  test("이름이 내장 레시피와 겹치지 않고 식별자도 겹치지 않는다", () => {
    const builtInNames = new Set(RECIPES.map((recipe) => recipe.name));
    const builtInIds = new Set(RECIPES.map((recipe) => recipe.id));
    for (const recipe of MFDS_RECIPES) {
      expect(builtInNames.has(recipe.name), recipe.name).toBe(false);
      expect(builtInIds.has(recipe.id), recipe.id).toBe(false);
    }
  });

  test("재료 이름은 앱이 정한 이름 목록 안에 있고 기본양념 구분도 목록과 같다", () => {
    for (const recipe of MFDS_RECIPES) {
      for (const ingredient of recipe.ingredients) {
        const inBasic = ingredient.name in BASIC_VOCABULARY;
        const inMain = ingredient.name in MAIN_VOCABULARY;
        expect(inBasic || inMain, `${recipe.name}: ${ingredient.name}`).toBe(true);
        expect(Boolean(ingredient.basic), `${recipe.name}: ${ingredient.name}`).toBe(
          inBasic
        );
      }
    }
  });

  test("추천에 쓰이는 전체 목록은 내장, DB, 사용자 레시피 순서다", () => {
    const custom = {
      id: "custom-1",
      name: "내 메뉴",
      ingredients: [{ name: "두부" }],
      steps: [],
    };

    const all = allRecipes([custom]);

    expect(all.slice(0, RECIPES.length)).toEqual(RECIPES);
    expect(all.slice(RECIPES.length, RECIPES.length + MFDS_RECIPES.length)).toEqual(
      MFDS_RECIPES
    );
    expect(all.at(-1)).toEqual(custom);
  });
});

describe("재료 이름 제안", () => {
  test("DB 레시피의 기본양념이 아닌 재료 이름이 제안에 들어 있고 중복 없이 가나다순이다", () => {
    const names = new Set(
      MFDS_RECIPES.flatMap((recipe) =>
        recipe.ingredients.filter((item) => !item.basic).map((item) => item.name)
      )
    );
    expect(names.size).toBeGreaterThan(0);
    for (const name of names) expect(INGREDIENT_SUGGESTIONS).toContain(name);
    expect(new Set(INGREDIENT_SUGGESTIONS).size).toBe(INGREDIENT_SUGGESTIONS.length);
    expect([...INGREDIENT_SUGGESTIONS]).toEqual(
      [...INGREDIENT_SUGGESTIONS].sort((a, b) => a.localeCompare(b, "ko"))
    );
  });
});

describe("실행 중 외부 호출 없음", () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) return sourceFiles(path);
      return /\.(ts|tsx)$/.test(path) && !/\.test\.tsx?$/.test(path) ? [path] : [];
    });
  }

  test("앱 코드(app, components, lib)는 식품안전나라 API 주소를 부르지 않는다", () => {
    const offenders = ["app", "components", "lib"]
      .flatMap((dir) => sourceFiles(join(process.cwd(), dir)))
      .filter((file) => /openapi\.foodsafetykorea/.test(readFileSync(file, "utf8")));

    expect(offenders).toEqual([]);
  });
});
