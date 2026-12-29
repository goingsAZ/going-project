import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";

import { FamilyMembersCard } from "@/components/refood/family-members-card";
import { RefoodGate } from "@/components/refood/refood-gate";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { currentMembers, emptyState } from "@/lib/refood/state";
import { configureRefood, loadRefood } from "@/lib/refood/store";

const repo = createFakeRepository();
const savedNames = () =>
  currentMembers(repo.fake.accounts.get("user-1")?.state ?? emptyState()).map(
    (member) => member.name
  );

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
});

async function show() {
  await act(async () => {
    render(
      <RefoodGate>
        <FamilyMembersCard />
      </RefoodGate>
    );
  });
}

const list = () => screen.queryByRole("list", { name: "식구 목록" });
const shownNames = () =>
  within(list()!)
    .getAllByRole("listitem")
    .map((row) => row.getAttribute("data-name"));

async function add(name: string) {
  fireEvent.change(screen.getByLabelText("새 식구 이름"), { target: { value: name } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
  });
}

describe("설정의 식구", () => {
  test("새 계정은 식구가 없다고 안내한다", async () => {
    await show();

    expect(list()).not.toBeInTheDocument();
    expect(screen.getByText("아직 식구가 없어요")).toBeInTheDocument();
  });

  test("추가한 식구가 순서대로 보이고 계정에 저장된다", async () => {
    await show();

    await add("아빠");
    await add(" 첫째 ");

    expect(shownNames()).toEqual(["아빠", "첫째"]);
    expect(savedNames()).toEqual(["아빠", "첫째"]);
    expect(screen.getByLabelText("새 식구 이름")).toHaveValue("");
  });

  test("빈 이름이나 이미 있는 이름은 저장하지 않고 이유를 알려 준다", async () => {
    await show();
    await add("아빠");

    await add("  ");
    expect(screen.getByText("이름을 입력해 주세요.")).toBeInTheDocument();

    await add("아빠");
    expect(screen.getByText("이미 있는 식구예요.")).toBeInTheDocument();
    expect(savedNames()).toEqual(["아빠"]);
  });

  test("식구 이름을 바꿀 수 있다", async () => {
    await show();
    await add("아빠");

    fireEvent.click(screen.getByRole("button", { name: "아빠 이름 바꾸기" }));
    fireEvent.change(screen.getByLabelText("아빠의 새 이름"), { target: { value: "남편" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "저장" }));
    });

    expect(shownNames()).toEqual(["남편"]);
    expect(savedNames()).toEqual(["남편"]);
  });

  test("식구는 확인을 거쳐야 빠진다", async () => {
    await show();
    await add("아빠");
    await add("첫째");

    fireEvent.click(screen.getByRole("button", { name: "아빠 빼기" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("아빠를 식구에서 뺄까요?");
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "빼기" }));
    });

    expect(shownNames()).toEqual(["첫째"]);
    expect(savedNames()).toEqual(["첫째"]);
  });

  test("빼기 확인은 이름의 받침에 맞는 조사를 쓴다", async () => {
    await show();
    await add("남편");

    fireEvent.click(screen.getByRole("button", { name: "남편 빼기" }));

    expect(await screen.findByRole("alertdialog")).toHaveTextContent("남편을 식구에서 뺄까요?");
  });

  test("식사 기록이 있는 예전 계정은 가족1~가족4가 채워져 보인다", async () => {
    const state = {
      ...emptyState(),
      meals: [
        {
          id: "old",
          date: "2026-12-01",
          recipeName: "계란찜",
          comment: "",
          reactions: { 인: "liked" as const },
          usedUp: [],
        },
      ],
    };
    repo.fake.accounts.set("user-1", { state, revision: 1 });
    await loadRefood();

    await show();

    expect(shownNames()).toEqual(["가족1", "가족2", "가족3", "가족4"]);
  });

  test("저장에 실패하면 알리고 추가하지 않은 식구를 보여 주지 않는다", async () => {
    await show();
    await add("아빠");

    repo.fake.failNext = 1;
    await add("첫째");

    expect(screen.getByRole("alert")).toHaveTextContent("저장하지 못했어요");
    expect(shownNames()).toEqual(["아빠"]);
    expect(savedNames()).toEqual(["아빠"]);
    // 다시 시도할 수 있게 입력은 남겨 둔다.
    expect(screen.getByLabelText("새 식구 이름")).toHaveValue("첫째");
  });
});
