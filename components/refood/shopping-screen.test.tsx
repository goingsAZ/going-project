import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";

import { ShoppingScreen } from "@/components/refood/shopping-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { addIngredient, markUsedUp } from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const repo = createFakeRepository();
const saved = () => repo.fake.accounts.get("user-1")!.state;

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  repo.fake.failNext = 0;
  configureRefood(repo);
  await loadRefood();
});

async function add(name: string) {
  fireEvent.change(screen.getByLabelText("재료 이름"), { target: { value: name } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
  });
}

const rows = () =>
  within(screen.getByRole("list", { name: "장보기 목록" }))
    .getAllByRole("listitem")
    .map((row) => row.textContent);

describe("장보기 항목 추가", () => {
  test("재료 이름을 직접 입력해 추가하고 입력란을 비운다", async () => {
    render(<ShoppingScreen />);

    await add("  우유 ");

    expect(rows()).toEqual(["우유"]);
    expect(screen.getByLabelText("재료 이름")).toHaveValue("");
    expect(Object.keys(saved().shopping[0]).sort()).toEqual(["addedOn", "id", "name"]);
  });

  test("같은 이름을 여러 번 추가할 수 있고 한 줄씩 지울 수 있다", async () => {
    render(<ShoppingScreen />);

    await add("우유");
    await add("우유");
    expect(rows()).toEqual(["우유", "우유"]);

    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "우유 지우기" })[0]);
    });
    expect(rows()).toEqual(["우유"]);
  });

  test("다 쓴 재료는 계속 자동으로 들어온다", async () => {
    await updateRefood((state) => {
      const next = addIngredient(state, { name: "두부", expiresOn: "2027-01-05" }, "2026-12-28");
      return markUsedUp(next, next.inventory[0].id, "2026-12-28");
    });
    render(<ShoppingScreen />);

    expect(rows()).toEqual(["두부"]);
  });

  test("이름이 비어 있으면 추가하지 않고 알려 준다", async () => {
    render(<ShoppingScreen />);

    await add("   ");

    expect(screen.getByText("재료 이름을 입력해 주세요.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "장보기 목록" })).not.toBeInTheDocument();
  });

  test("저장에 실패하면 목록에 넣지 않고 입력한 이름을 남긴다", async () => {
    render(<ShoppingScreen />);
    repo.fake.failNext = 1;

    await add("우유");

    expect(screen.getByLabelText("재료 이름")).toHaveValue("우유");
    expect(screen.queryByRole("list", { name: "장보기 목록" })).not.toBeInTheDocument();
  });
});
