import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CalendarScreen } from "@/components/refood/calendar-screen";
import { RecommendScreen } from "@/components/refood/recommend-screen";
import { EditRecordScreen } from "@/components/refood/record-screen";
import { RefoodGate } from "@/components/refood/refood-gate";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import {
  addIngredient,
  addMember,
  currentMembers,
  deleteMeal,
  deleteRecipe,
  recordMeal,
  removeMember,
  type MealRecord,
  type Reaction,
} from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const repo = createFakeRepository();
const saved = () => repo.fake.accounts.get("user-1")!.state;

const DAY = "2026-12-20";
const TODAY = "2026-12-28";

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
  push.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 9, 0, 0));
  // 계란찜: 계란, 대파 + 기본양념(소금, 참기름)
  for (const [name, expiresOn] of [
    ["계란", "2027-01-05"],
    ["계란", "2027-01-09"],
    ["대파", "2027-01-06"],
    ["두부", "2027-01-07"],
  ]) {
    await updateRefood((state) => addIngredient(state, { name, expiresOn }, TODAY));
  }
  for (const name of ["둘째", "막내"]) {
    await updateRefood((state) => addMember(state, name));
  }
});

afterEach(() => {
  vi.useRealTimers();
});

const memberId = (name: string) =>
  currentMembers(saved()).find((member) => member.name === name)!.id;

/** Saves a 계란찜 dinner on DAY and returns its id. */
async function record(
  extra: Partial<Omit<MealRecord, "id" | "reactions">> = {},
  reactions: Record<string, Reaction> = {}
) {
  const byId = Object.fromEntries(
    Object.entries(reactions).map(([name, reaction]) => [memberId(name), reaction])
  );
  await updateRefood((state) =>
    recordMeal(
      state,
      {
        date: DAY,
        mealType: "저녁",
        recipeId: "steamed-egg",
        recipeName: "계란찜",
        comment: "",
        reactions: byId,
        usedUp: [],
        ...extra,
      },
      DAY
    )
  );
  return saved().meals.at(-1)!.id;
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const choice = (group: string, option: string) =>
  within(screen.getByRole("group", { name: group })).getByRole("button", { name: option });

const choose = (group: string, option: string) => fireEvent.click(choice(group, option));

const checkbox = (name: RegExp) => screen.getByRole("checkbox", { name });

async function save() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "기록 저장" }));
  });
}

const inventory = () => saved().inventory.map((item) => `${item.name} ${item.expiresOn}`);
const shopping = () => saved().shopping.map((item) => item.name);

describe("달력의 수정 진입점", () => {
  test("직접 입력한 메뉴, 종류 없는 예전 기록, 삭제한 메뉴의 기록에도 수정이 있다", async () => {
    const typed = await record({ recipeId: undefined, recipeName: "치킨 배달" });
    const legacy = await record({ mealType: undefined });
    await updateRefood((state) => deleteRecipe(state, "steamed-egg"));

    render(<CalendarScreen initialDate={DAY} />);

    expect(screen.getByRole("link", { name: "치킨 배달 기록 수정" })).toHaveAttribute(
      "href",
      `/record/edit/${typed}`
    );
    expect(screen.getByRole("link", { name: "계란찜 기록 수정" })).toHaveAttribute(
      "href",
      `/record/edit/${legacy}`
    );
  });
});

describe("식사 기록 수정", () => {
  test("저장한 날짜, 식사 종류, 메뉴, 코멘트, 식구 반응이 채워져 열린다", async () => {
    const id = await record(
      { mealType: "아침", comment: "부드러웠다" },
      { 둘째: "liked", 막내: "disliked" }
    );

    render(<EditRecordScreen mealId={id} />);

    expect(screen.getByLabelText("날짜")).toHaveValue(DAY);
    expect(choice("식사 종류", "아침")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("메뉴")).toHaveValue("계란찜");
    expect(screen.getByLabelText("코멘트")).toHaveValue("부드러웠다");
    expect(choice("둘째 반응", "잘 먹음")).toHaveAttribute("aria-pressed", "true");
    expect(choice("막내 반응", "싫어함")).toHaveAttribute("aria-pressed", "true");
  });

  test("저장하면 그 기록이 바뀌고 옮긴 날짜의 달력으로 간다", async () => {
    const id = await record();
    const other = await record({ recipeId: undefined, recipeName: "시리얼" });
    const view = render(<EditRecordScreen mealId={id} />);

    type("날짜", "2026-12-22");
    choose("식사 종류", "점심");
    type("코멘트", "간이 셌다");
    choose("둘째 반응", "잘 먹음");
    await save();

    expect(push).toHaveBeenCalledWith("/calendar?date=2026-12-22");
    expect(saved().meals.map((meal) => meal.id)).toEqual([id, other]);
    expect(saved().meals[0]).toMatchObject({
      date: "2026-12-22",
      mealType: "점심",
      comment: "간이 셌다",
    });
    expect(saved().meals[0].reactions[memberId("둘째")]).toBe("liked");

    view.unmount();
    render(<CalendarScreen initialDate="2026-12-22" />);
    expect(screen.getByRole("article", { name: "계란찜" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "12월 22일, 식사 기록 있음" })
    ).toBeInTheDocument();
  });

  test("날짜나 메뉴를 비우면 저장하지 않고 이유를 알린다", async () => {
    const id = await record();
    const before = saved();
    render(<EditRecordScreen mealId={id} />);

    type("날짜", "");
    type("메뉴", "  ");
    await save();

    expect(screen.getByText("날짜를 골라 주세요.")).toBeInTheDocument();
    expect(screen.getByText("메뉴를 고르거나 적어 주세요.")).toBeInTheDocument();
    expect(saved()).toBe(before);
    expect(push).not.toHaveBeenCalled();
  });

  test("메뉴를 바꾸지 않으면 삭제한 메뉴라도 이름과 레시피 연결이 그대로다", async () => {
    const id = await record();
    await updateRefood((state) => deleteRecipe(state, "steamed-egg"));
    render(<EditRecordScreen mealId={id} />);

    expect(screen.queryByRole("group", { name: "다 쓴 재료" })).not.toBeInTheDocument();
    type("코멘트", "또 해 먹자");
    await save();

    expect(saved().meals[0]).toMatchObject({
      recipeId: "steamed-egg",
      recipeName: "계란찜",
      comment: "또 해 먹자",
    });
  });

  test("목록의 메뉴로 바꾸면 그 레시피와 연결되고, 직접 적은 메뉴는 기록에만 남는다", async () => {
    const id = await record();
    const view = render(<EditRecordScreen mealId={id} />);
    type("메뉴", "간장 두부조림");
    await save();
    expect(saved().meals[0]).toMatchObject({
      recipeId: "soy-braised-tofu",
      recipeName: "간장 두부조림",
    });
    view.unmount();

    render(<EditRecordScreen mealId={id} />);
    type("메뉴", "치킨 배달");
    await save();

    expect(saved().meals[0].recipeName).toBe("치킨 배달");
    expect(saved().meals[0].recipeId).toBeUndefined();
    expect(saved().customRecipes).toEqual([]);
  });

  test("식사 종류가 없던 기록은 아무것도 선택되지 않고, 고르지 않으면 종류 없이 저장된다", async () => {
    const id = await record({ mealType: undefined });
    render(<EditRecordScreen mealId={id} />);

    const group = screen.getByRole("group", { name: "식사 종류" });
    expect(within(group).queryAllByRole("button", { pressed: true })).toHaveLength(0);
    await save();

    expect(saved().meals[0].mealType).toBeUndefined();
  });

  test("반응이 남은 뺀 식구는 보이고, 그대로 저장해도 지난 반응이 사라지지 않는다", async () => {
    await updateRefood((state) => addMember(state, "첫째"));
    const id = await record({}, { 둘째: "liked", 첫째: "disliked", 막내: "none" });
    const 첫째 = memberId("첫째");
    const 막내 = memberId("막내");
    await updateRefood((state) => removeMember(state, 첫째));
    await updateRefood((state) => removeMember(state, 막내));
    await updateRefood((state) => addMember(state, "아빠"));
    const before = saved().meals[0].reactions;

    render(<EditRecordScreen mealId={id} />);

    expect(choice("첫째 반응", "싫어함")).toHaveAttribute("aria-pressed", "true");
    expect(choice("아빠 반응", "표시 안 함")).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("group", { name: "막내 반응" })).not.toBeInTheDocument();
    await save();

    expect(saved().meals[0].reactions).toMatchObject(before);
  });

  test("뺀 식구의 반응도 고칠 수 있다", async () => {
    const id = await record({}, { 막내: "disliked" });
    const 막내 = memberId("막내");
    await updateRefood((state) => removeMember(state, 막내));

    render(<EditRecordScreen mealId={id} />);
    choose("막내 반응", "잘 먹음");
    await save();

    expect(saved().meals[0].reactions[막내]).toBe("liked");
  });
});

describe("수정하며 다 쓴 재료 체크", () => {
  test("저장한 체크는 해제할 수 없고, 새로 체크한 재료만 냉장고에서 빠진다", async () => {
    const id = await record({ usedUp: ["계란"] });
    render(<EditRecordScreen mealId={id} />);

    expect(checkbox(/계란/)).toHaveAttribute("aria-checked", "true");
    expect(checkbox(/계란/)).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(checkbox(/계란/));
    expect(checkbox(/계란/)).toHaveAttribute("aria-checked", "true");
    fireEvent.click(checkbox(/대파/));
    fireEvent.click(checkbox(/참기름/));
    await save();

    // 계란은 기록할 때 빠진 하나 말고는 더 빠지지 않는다.
    expect(inventory()).toEqual(["계란 2027-01-09", "두부 2027-01-07"]);
    expect(shopping()).toEqual(["계란", "대파", "참기름"]);
    expect(saved().disposals.map((entry) => [entry.name, entry.on, entry.kind])).toEqual([
      ["계란", DAY, "used"],
      ["대파", TODAY, "used"],
    ]);
    expect(saved().meals[0].usedUp).toEqual(["계란", "대파", "참기름"]);
  });

  test("새로 체크하면 유통기한이 가장 이른 것 하나가 빠진다", async () => {
    const id = await record();
    render(<EditRecordScreen mealId={id} />);

    fireEvent.click(checkbox(/계란/));
    await save();

    expect(inventory()).toEqual([
      "계란 2027-01-09",
      "대파 2027-01-06",
      "두부 2027-01-07",
    ]);
  });

  test("메뉴를 바꾸면 저장 안 한 체크는 지워지고, 저장한 체크는 되돌리지 않는다", async () => {
    const id = await record({ usedUp: ["대파"] });
    render(<EditRecordScreen mealId={id} />);
    fireEvent.click(checkbox(/계란/));

    type("메뉴", "간장 두부조림");

    expect(screen.queryByRole("checkbox", { name: /계란/ })).not.toBeInTheDocument();
    expect(checkbox(/두부/)).toHaveAttribute("aria-checked", "false");
    // 두 메뉴에 모두 있는 대파는 저장한 체크 그대로다.
    expect(checkbox(/대파/)).toHaveAttribute("aria-checked", "true");
    expect(checkbox(/대파/)).toHaveAttribute("aria-disabled", "true");
    await save();

    expect(inventory()).toEqual([
      "계란 2027-01-05",
      "계란 2027-01-09",
      "두부 2027-01-07",
    ]);
    expect(shopping()).toEqual(["대파"]);
    expect(saved().disposals).toHaveLength(1);
  });

  test("그사이 다른 기기에서 같은 재료를 체크했으면 한 번 더 빠지지 않는다", async () => {
    const id = await record();
    render(<EditRecordScreen mealId={id} />);
    fireEvent.click(checkbox(/계란/));
    const { state, revision } = repo.fake.accounts.get("user-1")!;
    repo.fake.accounts.set("user-1", {
      state: {
        ...state,
        inventory: state.inventory.slice(1),
        meals: state.meals.map((meal) => ({ ...meal, usedUp: ["계란"] })),
      },
      revision: revision + 1,
    });

    await save();

    expect(inventory()).toEqual([
      "계란 2027-01-09",
      "대파 2027-01-06",
      "두부 2027-01-07",
    ]);
    expect(saved().meals[0].usedUp).toEqual(["계란"]);
  });
});

describe("저장하지 않는 경우", () => {
  test("저장하지 않고 벗어나면 아무것도 바뀌지 않는다", async () => {
    const id = await record();
    const before = repo.fake.accounts.get("user-1");
    const view = render(<EditRecordScreen mealId={id} />);

    type("코멘트", "바꾸는 중");
    fireEvent.click(checkbox(/계란/));
    view.unmount();

    expect(repo.fake.accounts.get("user-1")).toBe(before);
  });

  test("저장에 실패하면 알리고 입력을 남겨 다시 저장할 수 있다", async () => {
    const id = await record();
    const before = saved();
    await act(async () => {
      render(
        <RefoodGate>
          <EditRecordScreen mealId={id} />
        </RefoodGate>
      );
    });
    type("코멘트", "다시 저장");
    fireEvent.click(checkbox(/계란/));
    repo.fake.failNext = 1;
    await save();

    expect(screen.getByRole("alert")).toHaveTextContent("저장하지 못했어요");
    expect(screen.getByLabelText("코멘트")).toHaveValue("다시 저장");
    expect(checkbox(/계란/)).toHaveAttribute("aria-checked", "true");
    expect(saved()).toBe(before);
    expect(push).not.toHaveBeenCalled();

    await save();
    expect(saved().meals[0].comment).toBe("다시 저장");
  });

  test("없는 기록을 열면 찾을 수 없다고 알린다", () => {
    render(<EditRecordScreen mealId="gone" />);

    expect(screen.getByText("찾을 수 없는 기록이에요.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "기록 저장" })).not.toBeInTheDocument();
  });

  test("열어 둔 동안 다른 기기에서 삭제했으면 되살리지 않고 알린다", async () => {
    const id = await record();
    render(<EditRecordScreen mealId={id} />);
    fireEvent.click(checkbox(/계란/));
    const { state, revision } = repo.fake.accounts.get("user-1")!;
    const elsewhere = deleteMeal(state, id);
    repo.fake.accounts.set("user-1", { state: elsewhere, revision: revision + 1 });

    await save();

    expect(saved().meals).toEqual([]);
    expect(saved().inventory).toEqual(elsewhere.inventory);
    expect(saved().shopping).toEqual(elsewhere.shopping);
    expect(screen.getByText("찾을 수 없는 기록이에요.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

test("추천 카드의 지난 반응은 수정한 날짜와 반응을 따른다", async () => {
  await record({ date: "2026-12-10" }, { 막내: "liked" });
  const id = await record({ date: "2026-12-20" }, { 둘째: "liked" });
  const past = () => {
    const view = render(<RecommendScreen />);
    const card = screen.getByRole("article", { name: "계란찜" });
    const text = within(card).getByRole("group", { name: "지난 반응" }).textContent;
    view.unmount();
    return text;
  };

  let view = render(<EditRecordScreen mealId={id} />);
  choose("둘째 반응", "싫어함");
  await save();
  view.unmount();
  expect(past()).toContain("12월 20일에 먹었을 때싫어함둘째");

  view = render(<EditRecordScreen mealId={id} />);
  type("날짜", "2026-12-01");
  await save();
  view.unmount();
  expect(past()).toContain("12월 10일에 먹었을 때잘 먹음막내");
});
