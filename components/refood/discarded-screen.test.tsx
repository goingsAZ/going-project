import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { DiscardedScreen } from "@/components/refood/discarded-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import {
  addIngredient,
  discardIngredient,
  markUsedUp,
  noReactions,
  recordMeal,
} from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const repo = createFakeRepository();

/** Registers an ingredient and takes it out of the fridge on `on`. */
async function leave(name: string, on: string, how = discardIngredient) {
  await updateRefood((state) => {
    const added = addIngredient(state, { name, expiresOn: on }, on);
    return how(added, added.inventory.at(-1)!.id, on);
  });
}

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 30, 9, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

function pick(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function group(name: string) {
  return screen.queryByRole("button", { name: new RegExp(`^${name}`) });
}

async function removeRecord(name: string, day: string) {
  await click(screen.getByRole("button", { name: `${day} ${name} 버린 기록 삭제` }));
  await click(
    within(screen.getByRole("alertdialog")).getByRole("button", { name: "삭제" })
  );
}

const discards = () =>
  repo.fake.accounts
    .get("user-1")!
    .state.disposals.filter((entry) => entry.kind === "discarded");

describe("버린 재료", () => {
  test("기본 기간은 오늘을 포함한 최근 30일이다", async () => {
    await leave("두부", "2026-12-01"); // 30일째
    await leave("양파", "2026-11-30"); // 31일째
    render(<DiscardedScreen />);

    expect(screen.getByLabelText("시작일")).toHaveValue("2026-12-01");
    expect(screen.getByLabelText("끝일")).toHaveValue("2026-12-30");
    expect(group("두부")).toBeInTheDocument();
    expect(group("양파")).not.toBeInTheDocument();
  });

  test("다른 기간을 고르면 그 기간의 기록만 센다", async () => {
    await leave("두부", "2026-12-20");
    await leave("양파", "2026-11-10");
    render(<DiscardedScreen />);

    pick("시작일", "2026-11-01");
    pick("끝일", "2026-11-30");

    expect(group("양파")).toBeInTheDocument();
    expect(group("두부")).not.toBeInTheDocument();
  });

  test("재료 이름별 횟수를 보여 주고 펼치면 버린 날짜가 나온다", async () => {
    await leave("두부", "2026-12-10");
    await leave("두부", "2026-12-20");
    await leave("양파", "2026-12-15");
    await leave("계란", "2026-12-15", markUsedUp);
    render(<DiscardedScreen />);

    expect(group("두부")).toHaveTextContent("2번");
    expect(group("양파")).toHaveTextContent("1번");
    expect(group("계란")).not.toBeInTheDocument();

    await click(group("두부")!);

    const dates = screen.getByRole("list", { name: "두부 버린 날짜" });
    expect(
      within(dates).getAllByRole("listitem").map((row) => row.textContent)
    ).toEqual(["12월 20일", "12월 10일"]);
  });

  test("기록 한 건만 확인 뒤에 삭제하고 횟수를 바로 고친다", async () => {
    await leave("두부", "2026-12-10");
    await leave("두부", "2026-12-20");
    await leave("양파", "2026-12-15");
    render(<DiscardedScreen />);
    await click(group("두부")!);

    await removeRecord("두부", "12월 20일");

    expect(group("두부")).toHaveTextContent("1번");
    expect(group("양파")).toHaveTextContent("1번");
    expect(discards().map((entry) => [entry.name, entry.on])).toEqual([
      ["두부", "2026-12-10"],
      ["양파", "2026-12-15"],
    ]);
  });

  test("확인 창에서 취소하면 기록이 남는다", async () => {
    await leave("두부", "2026-12-10");
    render(<DiscardedScreen />);
    await click(group("두부")!);

    await click(screen.getByRole("button", { name: "12월 10일 두부 버린 기록 삭제" }));
    await click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "취소" })
    );

    expect(discards()).toHaveLength(1);
  });

  test("저장에 실패하면 기록이 화면에 그대로 남는다", async () => {
    await leave("두부", "2026-12-10");
    render(<DiscardedScreen />);
    await click(group("두부")!);
    repo.fake.failNext = 1;

    await removeRecord("두부", "12월 10일");

    expect(group("두부")).toHaveTextContent("1번");
    expect(discards()).toHaveLength(1);
  });

  test("기간에 버린 기록이 없으면 알려 준다", () => {
    render(<DiscardedScreen />);

    expect(screen.getByText("이 기간에 버린 재료가 없어요")).toBeInTheDocument();
  });

  test("시작일이 끝일보다 늦으면 기간을 다시 고르라고 알린다", async () => {
    await leave("두부", "2026-12-10");
    render(<DiscardedScreen />);

    pick("시작일", "2026-12-31");

    expect(screen.getByText("시작일이 끝일보다 늦어요.")).toBeInTheDocument();
    expect(group("두부")).not.toBeInTheDocument();
  });
});

/** Saves a meal on `on` that marks `name` (already in the fridge) as used up. */
async function cookWith(name: string, on: string) {
  await updateRefood((state) => {
    const added = addIngredient(state, { name, expiresOn: on }, on);
    return recordMeal(
      added,
      { date: on, recipeName: "찌개", comment: "", reactions: noReactions([]), usedUp: [name] },
      on
    );
  });
}

const tab = (name: string) => screen.getByRole("tab", { name });

describe("다 쓴 재료", () => {
  test("처음 열면 버린 재료 탭이 선택되어 있고 다 쓴 재료 탭으로 옮길 수 있다", async () => {
    await leave("두부", "2026-12-10");
    await leave("양파", "2026-12-12", markUsedUp);
    render(<DiscardedScreen />);

    expect(tab("버린 재료")).toHaveAttribute("aria-selected", "true");
    expect(tab("다 쓴 재료")).toHaveAttribute("aria-selected", "false");
    expect(group("두부")).toBeInTheDocument();

    await click(tab("다 쓴 재료"));

    expect(tab("다 쓴 재료")).toHaveAttribute("aria-selected", "true");
    expect(group("양파")).toBeInTheDocument();
    expect(group("두부")).not.toBeInTheDocument();
  });

  test("다 쓴 재료 탭을 지정해 열 수 있다", async () => {
    await leave("양파", "2026-12-12", markUsedUp);
    render(<DiscardedScreen initialTab="used" />);

    expect(tab("다 쓴 재료")).toHaveAttribute("aria-selected", "true");
    expect(group("양파")).toBeInTheDocument();
  });

  test("다 씀과 식사 기록의 다 쓴 재료를 재료별 횟수와 날짜로 보여 주고 버린 기록은 뺀다", async () => {
    await leave("두부", "2026-12-10", markUsedUp);
    await cookWith("두부", "2026-12-20");
    await leave("계란", "2026-12-15", markUsedUp);
    await leave("양파", "2026-12-15", markUsedUp);
    await leave("우유", "2026-12-15");
    render(<DiscardedScreen initialTab="used" />);

    expect(screen.getByRole("heading", { name: "모두 4번 다 썼어요" })).toBeInTheDocument();
    const triggers = screen
      .getAllByRole("button")
      .filter((button) => button.hasAttribute("aria-expanded"));
    expect(triggers.map((button) => button.textContent)).toEqual([
      "두부2번",
      "계란1번",
      "양파1번",
    ]);
    expect(group("우유")).not.toBeInTheDocument();

    await click(group("두부")!);

    const dates = screen.getByRole("list", { name: "두부 다 쓴 날짜" });
    expect(
      within(dates).getAllByRole("listitem").map((row) => row.textContent)
    ).toEqual(["12월 20일", "12월 10일"]);
    expect(within(dates).queryByRole("button")).not.toBeInTheDocument();
  });

  test("기간은 두 탭이 함께 쓴다", async () => {
    await leave("두부", "2026-11-10", markUsedUp);
    await leave("양파", "2026-12-20", markUsedUp);
    render(<DiscardedScreen />);

    pick("시작일", "2026-11-01");
    pick("끝일", "2026-11-30");
    await click(tab("다 쓴 재료"));

    expect(screen.getByLabelText("시작일")).toHaveValue("2026-11-01");
    expect(screen.getByLabelText("끝일")).toHaveValue("2026-11-30");
    expect(group("두부")).toBeInTheDocument();
    expect(group("양파")).not.toBeInTheDocument();
  });

  test("시작일이 끝일보다 늦으면 다 쓴 재료 탭도 목록 대신 알림을 보여 준다", async () => {
    await leave("두부", "2026-12-10", markUsedUp);
    render(<DiscardedScreen initialTab="used" />);

    pick("시작일", "2026-12-31");

    expect(screen.getByText("시작일이 끝일보다 늦어요.")).toBeInTheDocument();
    expect(group("두부")).not.toBeInTheDocument();
  });

  test("기간에 다 쓴 기록이 없으면 알려 준다", async () => {
    await leave("두부", "2026-12-10");
    render(<DiscardedScreen initialTab="used" />);

    expect(screen.getByText("이 기간에 다 쓴 재료가 없어요")).toBeInTheDocument();
  });
});
