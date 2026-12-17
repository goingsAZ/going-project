import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { InventoryScreen } from "@/components/refood/inventory-screen";
import { RecordScreen } from "@/components/refood/record-screen";
import { RefoodGate } from "@/components/refood/refood-gate";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { addIngredient, emptyState } from "@/lib/refood/state";
import { STORAGE_KEY, configureRefood } from "@/lib/refood/store";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function deviceRecords() {
  const state = addIngredient(
    emptyState(),
    { name: "두부", expiresOn: "2026-12-25" },
    "2026-12-17"
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

async function open(repo = createFakeRepository()) {
  configureRefood(repo);
  await act(async () => {
    render(
      <RefoodGate>
        <InventoryScreen />
      </RefoodGate>
    );
  });
  return repo;
}

async function click(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

beforeEach(() => {
  localStorage.clear();
  push.mockReset();
});

describe("기기 기록 가져오기 선택", () => {
  test("계정이 비어 있고 기기에 기록이 있으면 가져올지 묻고, 가져오면 화면에 보인다", async () => {
    deviceRecords();
    const repo = await open();

    expect(screen.getByText("이 기기의 기록을 가져올까요?")).toBeInTheDocument();
    expect(screen.queryByLabelText("재료 이름")).not.toBeInTheDocument();

    await click("가져오기");

    expect(screen.getByLabelText("재료 이름")).toBeInTheDocument();
    expect(document.querySelector('[data-name="두부"]')).not.toBeNull();
    expect(repo.fake.accounts.get("user-1")?.state.inventory).toHaveLength(1);
  });

  test("가져오지 않기를 고르면 빈 냉장고로 시작한다", async () => {
    deviceRecords();
    await open();

    await click("가져오지 않기");

    expect(screen.getByLabelText("재료 이름")).toBeInTheDocument();
    expect(document.querySelector("[data-name]")).toBeNull();
  });

  test("기기에 기록이 없으면 묻지 않고 바로 화면을 연다", async () => {
    await open();

    expect(screen.queryByText("이 기기의 기록을 가져올까요?")).not.toBeInTheDocument();
    expect(screen.getByLabelText("재료 이름")).toBeInTheDocument();
  });

  test("가져오기가 실패하면 안내하고 다시 시도할 수 있다", async () => {
    deviceRecords();
    const repo = createFakeRepository();
    await open(repo);

    repo.fake.failNext = 1;
    await click("가져오기");
    expect(screen.getByRole("alert")).toHaveTextContent("저장하지 못했어요");
    expect(repo.fake.accounts.size).toBe(0);

    await click("가져오기");
    expect(screen.getByLabelText("재료 이름")).toBeInTheDocument();
  });
});

describe("저장 실패", () => {
  test("재료 등록이 저장되지 못하면 목록에 나타나지 않고 입력은 남는다", async () => {
    const repo = await open();
    repo.fake.failNext = 1;

    fireEvent.change(screen.getByLabelText("재료 이름"), { target: { value: "두부" } });
    fireEvent.change(screen.getByLabelText("유통기한"), {
      target: { value: "2026-12-25" },
    });
    await click("등록");

    expect(screen.getByRole("alert")).toHaveTextContent("저장하지 못했어요");
    expect(document.querySelector('[data-name="두부"]')).toBeNull();
    expect(screen.getByLabelText("재료 이름")).toHaveValue("두부");

    await click("등록");
    expect(document.querySelector('[data-name="두부"]')).not.toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("식사 기록이 저장되지 못하면 달력으로 넘어가지 않고 다시 저장할 수 있다", async () => {
    const repo = createFakeRepository();
    configureRefood(repo);
    await act(async () => {
      render(
        <RefoodGate>
          <RecordScreen recipeId="steamed-egg" />
        </RefoodGate>
      );
    });
    repo.fake.failNext = 1;

    await click("기록 저장");
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("저장하지 못했어요");

    await click("기록 저장");
    expect(push).toHaveBeenCalledTimes(1);
    expect(repo.fake.accounts.get("user-1")?.state.meals).toHaveLength(1);
  });
});

describe("로그인하지 않은 경우", () => {
  test("불러오지 못했다고 알리고 로그인으로 가는 길을 보여 준다", async () => {
    await open(createFakeRepository({ userId: null }));

    expect(screen.getByText("로그인이 필요해요.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "로그인" })).toHaveAttribute(
      "href",
      "/auth/login"
    );
  });
});
