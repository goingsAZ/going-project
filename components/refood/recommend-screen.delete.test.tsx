import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";

import { CalendarScreen } from "@/components/refood/calendar-screen";
import { RecommendScreen } from "@/components/refood/recommend-screen";
import { RecordScreen } from "@/components/refood/record-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { addIngredient, addRecipe, noReactions, recordMeal } from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const repo = createFakeRepository();
const saved = () => repo.fake.accounts.get("user-1")!.state;

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
  // 계란찜(내장)과 내가 추가한 '파계란국'이 함께 추천된다.
  await updateRefood((state) => {
    let next = state;
    for (const name of ["계란", "대파"]) {
      next = addIngredient(next, { name, expiresOn: "2027-01-05" }, "2026-12-28");
    }
    return addRecipe(next, {
      name: "파계란국",
      spicy: false,
      ingredients: [
        { name: "계란", basic: false },
        { name: "대파", basic: false },
      ],
      steps: [],
    });
  });
});

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

async function remove(name: string) {
  await click(screen.getByRole("button", { name: `${name} 삭제` }));
  await click(
    within(screen.getByRole("alertdialog")).getByRole("button", { name: "삭제" })
  );
}

const card = (name: string) => screen.queryByRole("article", { name: new RegExp(name) });

describe("추천 메뉴 삭제", () => {
  test("내장 메뉴를 삭제하면 다시 열어도 추천에 나오지 않는다", async () => {
    const view = render(<RecommendScreen />);
    expect(card("계란찜")).toBeInTheDocument();

    await remove("계란찜");

    expect(card("계란찜")).not.toBeInTheDocument();
    expect(card("파계란국")).toBeInTheDocument();
    view.unmount();
    configureRefood(repo);
    await loadRefood();
    render(<RecommendScreen />);
    expect(card("계란찜")).not.toBeInTheDocument();
  });

  test("직접 추가한 메뉴를 삭제하면 저장된 레시피에서도 사라진다", async () => {
    render(<RecommendScreen />);

    await remove("파계란국");

    expect(card("파계란국")).not.toBeInTheDocument();
    expect(saved().customRecipes).toEqual([]);
  });

  test("삭제한 메뉴는 식사 기록 화면에서 찾을 수 없다", async () => {
    const view = render(<RecommendScreen />);
    await remove("계란찜");
    view.unmount();

    render(<RecordScreen recipeId="steamed-egg" />);

    expect(screen.getByText("찾을 수 없는 메뉴예요.")).toBeInTheDocument();
  });

  test("지난 식사 기록은 메뉴 이름과 내용을 그대로 보여 준다", async () => {
    await updateRefood((state) =>
      recordMeal(
        state,
        {
          date: "2026-12-27",
          recipeId: "steamed-egg",
          recipeName: "계란찜",
          comment: "부드러웠다",
          reactions: noReactions([]),
          usedUp: [],
        },
        "2026-12-28"
      )
    );
    const view = render(<RecommendScreen />);
    await remove("계란찜");
    view.unmount();

    render(<CalendarScreen initialDate="2026-12-27" />);

    expect(screen.getByRole("article", { name: /계란찜/ })).toHaveTextContent("부드러웠다");
  });

  test("저장에 실패하면 메뉴가 그대로 남는다", async () => {
    render(<RecommendScreen />);
    repo.fake.failNext = 1;

    await remove("계란찜");

    expect(card("계란찜")).toBeInTheDocument();
  });
});
