import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CalendarScreen } from "@/components/refood/calendar-screen";
import { RecordScreen } from "@/components/refood/record-screen";
import { RecommendScreen } from "@/components/refood/recommend-screen";
import { ShoppingScreen } from "@/components/refood/shopping-screen";
import {
  addIngredient,
  addMember,
  currentMembers,
  removeMember,
  renameMember,
} from "@/lib/refood/state";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const repo = createFakeRepository();

function savedState() {
  return repo.fake.accounts.get("user-1")!.state;
}

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  configureRefood(repo);
  await loadRefood();
  push.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 17, 9, 0, 0));
  // 계란찜: 계란, 대파 + 기본양념(소금, 참기름)
  for (const [name, expiresOn] of [
    ["계란", "2026-12-25"],
    ["대파", "2026-12-26"],
  ]) {
    await updateRefood((state) =>
      addIngredient(state, { name, expiresOn }, "2026-12-17")
    );
  }
  for (const name of ["아빠", "첫째", "둘째", "막내"]) {
    await updateRefood((state) => addMember(state, name));
  }
});

const memberId = (name: string) =>
  currentMembers(savedState()).find((member) => member.name === name)!.id;

afterEach(() => {
  vi.useRealTimers();
});

async function save() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "기록 저장" }));
  });
}

function chooseReaction(member: string, reaction: string) {
  const group = screen.getByRole("group", { name: `${member} 반응` });
  fireEvent.click(within(group).getByRole("button", { name: reaction }));
}

function showCalendar(date: string) {
  return render(<CalendarScreen initialDate={date} />);
}

describe("식사 기록", () => {
  test("날짜는 오늘이 기본이고 바꿀 수 있다", async () => {
    render(<RecordScreen recipeId="steamed-egg" />);

    const date = screen.getByLabelText("날짜");
    expect(date).toHaveValue("2026-12-17");

    fireEvent.change(date, { target: { value: "2026-12-15" } });
    await save();

    expect(push).toHaveBeenCalledWith("/calendar?date=2026-12-15");
    showCalendar("2026-12-15");
    expect(
      screen.getByRole("article", { name: "계란찜" })
    ).toBeInTheDocument();
  });

  test("코멘트와 식구별 반응을 남길 수 있다", async () => {
    render(<RecordScreen recipeId="steamed-egg" />);

    expect(
      within(screen.getByRole("group", { name: "첫째 반응" })).getByRole("button", {
        name: "표시 안 함",
      })
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.change(screen.getByLabelText("코멘트"), {
      target: { value: "두 그릇 먹음" },
    });
    chooseReaction("아빠", "잘 먹음");
    chooseReaction("둘째", "잘 먹음");
    chooseReaction("막내", "싫어함");
    chooseReaction("막내", "표시 안 함");
    chooseReaction("막내", "싫어함");
    await save();

    showCalendar("2026-12-17");
    const meal = screen.getByRole("article", { name: "계란찜" });
    expect(meal).toHaveTextContent("두 그릇 먹음");
    expect(meal).toHaveTextContent("잘 먹음아빠, 둘째");
    expect(meal).toHaveTextContent("싫어함막내");
    expect(meal).not.toHaveTextContent("첫째");
  });

  test("식구 반응에는 계정의 현재 식구만 추가한 순서대로 나온다", async () => {
    await updateRefood((state) => removeMember(state, memberId("첫째")));

    render(<RecordScreen recipeId="steamed-egg" />);

    const reactions = screen.getByRole("group", { name: "식구 반응" });
    expect(
      within(reactions)
        .getAllByRole("group", { name: / 반응$/ })
        .map((group) => group.getAttribute("aria-label"))
    ).toEqual(["아빠 반응", "둘째 반응", "막내 반응"]);
  });

  test("식구가 없으면 설정으로 가는 안내가 나오고 반응 없이 기록된다", async () => {
    for (const name of ["아빠", "첫째", "둘째", "막내"]) {
      await updateRefood((state) => removeMember(state, memberId(name)));
    }

    render(<RecordScreen recipeId="steamed-egg" />);

    const reactions = screen.getByRole("group", { name: "식구 반응" });
    expect(within(reactions).queryAllByRole("button")).toHaveLength(0);
    expect(within(reactions).getByRole("link", { name: /설정/ })).toHaveAttribute(
      "href",
      "/settings"
    );
    await save();

    expect(savedState().meals).toHaveLength(1);
    expect(savedState().meals[0].reactions).toEqual({});
  });

  test("이름을 바꾼 식구와 뺀 식구의 지난 반응이 달력과 추천 카드에 남는다", async () => {
    render(<RecordScreen recipeId="steamed-egg" />);
    chooseReaction("아빠", "잘 먹음");
    chooseReaction("첫째", "싫어함");
    await save();
    cleanup();

    await updateRefood((state) => renameMember(state, memberId("아빠"), "남편"));
    await updateRefood((state) => removeMember(state, memberId("첫째")));

    showCalendar("2026-12-17");
    const meal = screen.getByRole("article", { name: "계란찜" });
    expect(meal).toHaveTextContent("잘 먹음남편");
    expect(meal).toHaveTextContent("싫어함첫째");
    expect(meal).not.toHaveTextContent("아빠");
    cleanup();

    render(<RecommendScreen />);
    const past = screen.getByRole("group", { name: "지난 반응" });
    expect(past).toHaveTextContent("잘 먹음남편");
    expect(past).toHaveTextContent("싫어함첫째");
  });

  test("체크한 재료는 재고에서 빠지고 장보기 목록에 들어가며, 체크하지 않은 재료는 남는다", async () => {
    render(<RecordScreen recipeId="steamed-egg" />);

    const used = screen.getByRole("group", { name: "다 쓴 재료" });
    expect(within(used).getAllByRole("checkbox")).toHaveLength(4);
    fireEvent.click(within(used).getByRole("checkbox", { name: /계란/ }));
    fireEvent.click(within(used).getByRole("checkbox", { name: /참기름/ }));
    await save();

    expect(savedState().inventory.map((item) => item.name)).toEqual(["대파"]);

    render(<ShoppingScreen />);
    const shopping = screen.getByRole("list", { name: "장보기 목록" });
    expect(
      within(shopping)
        .getAllByRole("listitem")
        .map((row) => row.textContent)
    ).toEqual(["계란", "참기름"]);
  });
});

test("기록 저장을 두 번 눌러도 식사는 한 번만 기록된다", async () => {
  render(<RecordScreen recipeId="steamed-egg" />);

  await act(async () => {
    const button = screen.getByRole("button", { name: "기록 저장" });
    fireEvent.click(button);
    fireEvent.click(button);
  });

  expect(savedState().meals).toHaveLength(1);
});

describe("달력", () => {
  test("기록이 있는 날짜가 구별되고, 날짜를 고르면 그날의 식사 기록이 보인다", async () => {
    render(<RecordScreen recipeId="steamed-egg" />);
    fireEvent.change(screen.getByLabelText("날짜"), {
      target: { value: "2026-12-10" },
    });
    fireEvent.change(screen.getByLabelText("코멘트"), {
      target: { value: "간이 딱 맞았다" },
    });
    await save();

    showCalendar("2026-12-17");

    expect(screen.getByText("이날은 식사 기록이 없어요")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /12월 17일/ })
    ).not.toHaveAccessibleName(/식사 기록 있음/);

    fireEvent.click(
      screen.getByRole("button", { name: "12월 10일, 식사 기록 있음" })
    );

    const meal = screen.getByRole("article", { name: "계란찜" });
    expect(meal).toHaveTextContent("간이 딱 맞았다");
    expect(meal).toHaveTextContent("식구 반응은 표시하지 않았어요");
  });
});
