import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";

import { InventoryScreen } from "@/components/refood/inventory-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { addIngredient } from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const repo = createFakeRepository();
const saved = () => repo.fake.accounts.get("user-1")!.state;

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
  for (const [name, expiresOn] of [
    ["두부", "2027-01-05"],
    ["두부", "2027-01-09"],
    ["양파", "2027-01-20"],
  ]) {
    await updateRefood((state) =>
      addIngredient(state, { name, expiresOn }, "2026-12-28")
    );
  }
});

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

async function remove(choice: "삭제" | "취소") {
  await click(screen.getAllByRole("button", { name: "두부 삭제" })[0]);
  await click(
    within(screen.getByRole("alertdialog")).getByRole("button", { name: choice })
  );
}

const rows = () =>
  within(screen.getByRole("list", { name: "냉장고 재료" }))
    .getAllByRole("listitem")
    .map((row) => row.getAttribute("data-name"));

describe("재료 삭제", () => {
  test("확인하면 그 재료만 재고에서 빠지고 버린 기록과 장보기 항목은 생기지 않는다", async () => {
    render(<InventoryScreen />);

    await remove("삭제");

    expect(rows()).toEqual(["두부", "양파"]);
    expect(saved().inventory.map((item) => item.expiresOn)).toEqual([
      "2027-01-09",
      "2027-01-20",
    ]);
    expect(saved().disposals).toEqual([]);
    expect(saved().shopping).toEqual([]);
  });

  test("취소하면 재료가 남는다", async () => {
    render(<InventoryScreen />);

    await remove("취소");

    expect(rows()).toEqual(["두부", "두부", "양파"]);
  });

  test("저장에 실패하면 재료가 목록에 그대로 남는다", async () => {
    render(<InventoryScreen />);
    repo.fake.failNext = 1;

    await remove("삭제");

    expect(rows()).toEqual(["두부", "두부", "양파"]);
  });
});
