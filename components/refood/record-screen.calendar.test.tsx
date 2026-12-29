import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CalendarScreen } from "@/components/refood/calendar-screen";
import { RecordScreen } from "@/components/refood/record-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { addIngredient, addMember, noReactions, recordMeal } from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const repo = createFakeRepository();
const saved = () => repo.fake.accounts.get("user-1")!.state;

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
  push.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 9, 0, 0));
  await updateRefood((state) =>
    addIngredient(state, { name: "계란", expiresOn: "2027-01-05" }, "2026-12-28")
  );
  for (const name of ["둘째", "막내"]) {
    await updateRefood((state) => addMember(state, name));
  }
});

afterEach(() => {
  vi.useRealTimers();
});

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const choose = (group: string, option: string) =>
  fireEvent.click(
    within(screen.getByRole("group", { name: group })).getByRole("button", { name: option })
  );

async function save() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "기록 저장" }));
  });
}

async function record(menu: string, mealType: string) {
  const view = render(<RecordScreen initialDate="2026-12-27" />);
  type("메뉴", menu);
  choose("식사 종류", mealType);
  await save();
  view.unmount();
}

const card = (name: string) => screen.getByRole("article", { name });

describe("달력에서 식사 기록 추가", () => {
  test("목록의 메뉴를 골라 날짜, 식사 종류, 코멘트, 식구 반응을 남긴다", async () => {
    const view = render(<RecordScreen initialDate="2026-12-27" />);
    expect(screen.getByLabelText("날짜")).toHaveValue("2026-12-27");

    type("메뉴", "계란찜");
    choose("식사 종류", "아침");
    type("코멘트", "부드러웠다");
    choose("둘째 반응", "잘 먹음");
    choose("막내 반응", "싫어함");
    await save();

    expect(push).toHaveBeenCalledWith("/calendar?date=2026-12-27");
    expect(saved().meals[0]).toMatchObject({ recipeId: "steamed-egg" });
    view.unmount();
    render(<CalendarScreen initialDate="2026-12-27" />);
    for (const text of ["아침", "부드러웠다", "둘째", "막내"]) {
      expect(card("계란찜")).toHaveTextContent(text);
    }
  });

  test("직접 입력한 메뉴는 식사 기록에만 남고 레시피 목록에 추가되지 않는다", async () => {
    await record("치킨 배달", "저녁");

    expect(saved().meals.map((meal) => [meal.recipeName, meal.recipeId])).toEqual([
      ["치킨 배달", undefined],
    ]);
    expect(saved().customRecipes).toEqual([]);
  });

  test("한 날짜에 식사 종류와 메뉴가 다른 기록을 여러 건 남긴다", async () => {
    await record("시리얼", "아침");
    await record("계란찜", "저녁");
    render(<CalendarScreen initialDate="2026-12-27" />);

    expect(card("시리얼")).toHaveTextContent("아침");
    expect(card("계란찜")).toHaveTextContent("저녁");
  });

  test("목록에서 고른 메뉴는 다 쓴 재료를 체크해 장보기로 보낼 수 있다", async () => {
    render(<RecordScreen initialDate="2026-12-27" />);
    type("메뉴", "계란찜");
    fireEvent.click(screen.getByRole("checkbox", { name: "계란" }));
    await save();

    expect(saved().shopping.map((item) => item.name)).toEqual(["계란"]);
  });

  test("다 쓴 재료를 체크한 뒤 메뉴를 바꾸면 체크는 따라가지 않는다", async () => {
    render(<RecordScreen initialDate="2026-12-27" />);
    type("메뉴", "계란찜");
    fireEvent.click(screen.getByRole("checkbox", { name: "계란" }));
    type("메뉴", "치킨 배달");
    await save();

    expect(saved().meals[0].usedUp).toEqual([]);
    expect(saved().shopping).toEqual([]);
  });

  test("메뉴를 비우면 저장하지 않고 알려 준다", async () => {
    render(<RecordScreen initialDate="2026-12-27" />);
    type("메뉴", "   ");
    await save();

    expect(screen.getByText("메뉴를 고르거나 적어 주세요.")).toBeInTheDocument();
    expect(saved().meals).toEqual([]);
  });

  test("추천 메뉴에서 시작한 기록도 식사 종류를 남기며 저녁이 기본이다", async () => {
    render(<RecordScreen recipeId="steamed-egg" />);
    await save();

    expect(saved().meals[0].mealType).toBe("저녁");
  });

  test("저장에 실패하면 입력을 남긴 채 화면에 머문다", async () => {
    render(<RecordScreen initialDate="2026-12-27" />);
    type("메뉴", "시리얼");
    repo.fake.failNext = 1;
    await save();

    expect(push).not.toHaveBeenCalled();
    expect(screen.getByLabelText("메뉴")).toHaveValue("시리얼");
    expect(saved().meals).toEqual([]);
  });
});

describe("달력", () => {
  test("고른 날짜로 식사 기록을 추가하러 갈 수 있다", () => {
    render(<CalendarScreen initialDate="2026-12-27" />);

    expect(screen.getByRole("link", { name: "식사 기록 추가" })).toHaveAttribute(
      "href",
      "/record?date=2026-12-27"
    );
  });

  test("식사 종류가 없던 예전 기록도 그대로 보인다", async () => {
    await updateRefood((state) =>
      recordMeal(
        state,
        {
          date: "2026-12-27",
          recipeId: "steamed-egg",
          recipeName: "계란찜",
          comment: "예전 기록",
          reactions: noReactions([]),
          usedUp: [],
        },
        "2026-12-28"
      )
    );
    render(<CalendarScreen initialDate="2026-12-27" />);

    expect(card("계란찜")).toHaveTextContent("예전 기록");
  });
});
