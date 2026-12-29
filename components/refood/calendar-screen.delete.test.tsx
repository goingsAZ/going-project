import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CalendarScreen } from "@/components/refood/calendar-screen";
import { RecommendScreen } from "@/components/refood/recommend-screen";
import { RefoodGate } from "@/components/refood/refood-gate";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import {
  addIngredient,
  addShoppingItem,
  noReactions,
  recordMeal,
  type MealRecord,
} from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const repo = createFakeRepository();
const saved = () => repo.fake.accounts.get("user-1")!.state;

const DAY = "2026-12-27";

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 9, 0, 0));
  // 계란찜이 추천되려면 계란과 대파가 모두 있어야 한다.
  for (const name of ["계란", "대파"]) {
    await updateRefood((state) =>
      addIngredient(state, { name, expiresOn: "2027-01-05" }, "2026-12-28")
    );
  }
});

afterEach(() => {
  vi.useRealTimers();
});

async function record(recipeName: string, extra: Partial<Omit<MealRecord, "id">> = {}) {
  await updateRefood((state) =>
    recordMeal(
      state,
      {
        date: DAY,
        mealType: "저녁",
        recipeName,
        comment: "",
        reactions: noReactions([]),
        usedUp: [],
        ...extra,
      },
      "2026-12-28"
    )
  );
}

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

const card = (name: string) => screen.queryByRole("article", { name });
const openDialog = (name: string) =>
  click(screen.getByRole("button", { name: `${name} 기록 삭제` }));
const dialog = () => screen.getByRole("alertdialog");

async function remove(name: string) {
  await openDialog(name);
  await click(within(dialog()).getByRole("button", { name: "삭제" }));
}

const renderCalendar = () => render(<CalendarScreen initialDate={DAY} />);

describe("식사 기록 삭제", () => {
  test("직접 입력한 메뉴와 식사 종류가 없는 예전 기록에도 메뉴 이름이 담긴 삭제 버튼이 있다", async () => {
    await record("치킨 배달");
    await record("계란찜", { recipeId: "steamed-egg", mealType: undefined });
    renderCalendar();

    expect(screen.getByRole("button", { name: "치킨 배달 기록 삭제" })).toBeInTheDocument();
    await remove("계란찜");
    expect(card("계란찜")).not.toBeInTheDocument();
  });

  test("확인 창은 메뉴 이름과 되돌릴 수 없다는 것을 알린다", async () => {
    await record("시리얼");
    renderCalendar();

    await openDialog("시리얼");

    expect(dialog()).toHaveTextContent("시리얼 기록을 삭제할까요?");
    expect(dialog()).toHaveTextContent("되돌릴 수 없어요");
    expect(dialog()).not.toHaveTextContent("냉장고와 장보기");
  });

  test("확인 창은 식사 종류를 함께 알리고, 종류가 없는 예전 기록은 메뉴 이름만 알린다", async () => {
    await record("계란찜", { mealType: "아침" });
    await record("시리얼", { mealType: undefined });
    renderCalendar();

    await openDialog("계란찜");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent(
      /^아침 계란찜 기록을 삭제할까요\?$/
    );
    await click(within(dialog()).getByRole("button", { name: "취소" }));

    await openDialog("시리얼");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent(
      /^시리얼 기록을 삭제할까요\?$/
    );
  });

  test("다 쓴 재료가 있던 기록은 냉장고와 장보기가 바뀌지 않는다고도 알린다", async () => {
    await record("계란찜", { usedUp: ["계란"] });
    renderCalendar();

    await openDialog("계란찜");

    expect(dialog()).toHaveTextContent("냉장고와 장보기 목록은 바뀌지 않아요");
  });

  test("취소하면 아무것도 바뀌지 않는다", async () => {
    await record("시리얼");
    renderCalendar();
    const before = repo.fake.accounts.get("user-1");

    await openDialog("시리얼");
    await click(within(dialog()).getByRole("button", { name: "취소" }));

    expect(card("시리얼")).toBeInTheDocument();
    expect(repo.fake.accounts.get("user-1")).toBe(before);
  });

  test("고른 기록만 지워지고 날짜는 그대로이며 다시 불러와도 나오지 않는다", async () => {
    await record("시리얼", { mealType: "아침" });
    await record("계란찜");
    const view = renderCalendar();

    await remove("시리얼");

    expect(card("시리얼")).not.toBeInTheDocument();
    expect(card("계란찜")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "12월 27일 식사" })).toBeInTheDocument();
    view.unmount();
    configureRefood(repo);
    await loadRefood();
    renderCalendar();
    expect(card("시리얼")).not.toBeInTheDocument();
    expect(card("계란찜")).toBeInTheDocument();
  });

  test("그날의 마지막 기록을 지우면 점이 없어지고 빈 상태가 보인다", async () => {
    await record("시리얼");
    renderCalendar();
    expect(screen.getByRole("button", { name: /12월 27일.*식사 기록 있음/ })).toBeInTheDocument();

    await remove("시리얼");

    expect(screen.queryByRole("button", { name: /식사 기록 있음/ })).not.toBeInTheDocument();
    expect(screen.getByText("이날은 식사 기록이 없어요")).toBeInTheDocument();
  });

  test("냉장고, 다 씀 이력, 장보기 목록, 레시피 목록은 바뀌지 않는다", async () => {
    await updateRefood((state) => addShoppingItem(state, "우유", "2026-12-28"));
    await record("계란찜", { recipeId: "steamed-egg", usedUp: ["계란"] });
    const before = saved();
    renderCalendar();

    await remove("계란찜");

    expect(saved()).toEqual({ ...before, meals: [] });
  });

  test("추천 카드의 지난 반응은 남은 가장 최근 기록을 따르고, 기록이 없으면 사라진다", async () => {
    await record("계란찜", { recipeId: "steamed-egg", date: "2026-12-20" });
    await record("계란찜", { recipeId: "steamed-egg" });
    const lastReaction = () => {
      const view = render(<RecommendScreen />);
      const text = screen.queryByRole("group", { name: "지난 반응" })?.textContent ?? null;
      view.unmount();
      return text;
    };
    expect(lastReaction()).toContain("12월 27일");

    let view = renderCalendar();
    await remove("계란찜");
    view.unmount();
    expect(lastReaction()).toContain("12월 20일");

    view = render(<CalendarScreen initialDate="2026-12-20" />);
    await remove("계란찜");
    view.unmount();
    expect(lastReaction()).toBeNull();
  });

  test("저장에 실패하면 카드가 남고 저장하지 못했다고 알린다", async () => {
    await record("시리얼");
    await act(async () => {
      render(
        <RefoodGate>
          <CalendarScreen initialDate={DAY} />
        </RefoodGate>
      );
    });
    repo.fake.failNext = 1;

    await remove("시리얼");

    expect(card("시리얼")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("저장하지 못했어요");
  });

  test("다른 기기에서 먼저 저장한 변경은 유지한 채 고른 기록만 지운다", async () => {
    await record("시리얼");
    renderCalendar();
    const { state, revision } = repo.fake.accounts.get("user-1")!;
    repo.fake.accounts.set("user-1", {
      state: addShoppingItem(state, "우유", "2026-12-28"),
      revision: revision + 1,
    });

    await remove("시리얼");

    expect(saved().meals).toEqual([]);
    expect(saved().shopping.map((item) => item.name)).toEqual(["우유"]);
  });
});
