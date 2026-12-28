import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { InventoryScreen } from "@/components/refood/inventory-screen";
import { ShoppingScreen } from "@/components/refood/shopping-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { configureRefood, loadRefood } from "@/lib/refood/store";

const TODAY = new Date(2026, 11, 17, 9, 0, 0);

beforeEach(async () => {
  localStorage.clear();
  configureRefood(createFakeRepository());
  await loadRefood();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(TODAY);
});

afterEach(() => {
  vi.useRealTimers();
});

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

async function register(name: string, expiresOn: string) {
  fireEvent.change(screen.getByLabelText("재료 이름"), {
    target: { value: name },
  });
  fireEvent.change(screen.getByLabelText("유통기한"), {
    target: { value: expiresOn },
  });
  await click(screen.getByRole("button", { name: "등록" }));
}

function inventoryRows() {
  const list = screen.getByRole("list", { name: "냉장고 재료" });
  return within(list).getAllByRole("listitem");
}

describe("냉장고 재고", () => {
  test("재료 이름과 유통기한을 입력해 등록하면 재고 목록에 나타난다", async () => {
    render(<InventoryScreen />);

    await register("두부", "2026-12-25");

    const rows = inventoryRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent("두부");
    expect(rows[0]).toHaveTextContent("12월 25일");
  });

  test("재고 목록은 유통기한이 가까운 순서로 보인다", async () => {
    render(<InventoryScreen />);

    await register("양파", "2026-12-30");
    await register("두부", "2026-12-19");
    await register("계란", "2026-12-24");

    expect(inventoryRows().map((row) => row.dataset.name)).toEqual([
      "두부",
      "계란",
      "양파",
    ]);
  });

  test("유통기한이 3일 이내로 남은 재료와 이미 지난 재료는 구별되게 표시된다", async () => {
    render(<InventoryScreen />);

    await register("우유", "2026-12-16");
    await register("두부", "2026-12-20");
    await register("양파", "2026-12-21");

    const [milk, tofu, onion] = inventoryRows();
    expect(milk).toHaveAttribute("data-expiry", "expired");
    expect(within(milk).getByText("지남")).toBeInTheDocument();
    expect(tofu).toHaveAttribute("data-expiry", "soon");
    expect(within(tofu).getByText("임박")).toBeInTheDocument();
    expect(onion).toHaveAttribute("data-expiry", "ok");
    expect(within(onion).queryByText(/임박|지남/)).not.toBeInTheDocument();
  });

  test("재료를 다 씀으로 정리하면 재고에서 빠지고 장보기 목록에 들어간다", async () => {
    render(<InventoryScreen />);
    await register("두부", "2026-12-25");
    await register("양파", "2026-12-30");

    await click(screen.getByRole("button", { name: "두부 다 씀" }));

    expect(inventoryRows().map((row) => row.dataset.name)).toEqual(["양파"]);

    render(<ShoppingScreen />);
    const shopping = screen.getByRole("list", { name: "장보기 목록" });
    expect(within(shopping).getByText("두부")).toBeInTheDocument();
  });

  test("재료를 버림으로 정리하면 재고에서 빠지고 장보기 목록에는 들어가지 않으며 버린 기록은 남는다", async () => {
    render(<InventoryScreen />);
    await register("두부", "2026-12-25");

    await click(screen.getByRole("button", { name: "두부 버림" }));

    expect(
      screen.queryByRole("list", { name: "냉장고 재료" })
    ).not.toBeInTheDocument();
    expect(screen.getByText("지금까지 버린 재료 1개")).toBeInTheDocument();

    render(<ShoppingScreen />);
    expect(
      screen.queryByRole("list", { name: "장보기 목록" })
    ).not.toBeInTheDocument();
  });

  test("이미 재고에 있는 이름을 다시 등록하려 하면 알려 주고, 그래도 등록할 수 있다", async () => {
    render(<InventoryScreen />);
    await register("두부", "2026-12-25");

    await register("두부", "2026-12-28");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "두부는 이미 냉장고에 있어요"
    );
    expect(inventoryRows()).toHaveLength(1);

    await click(screen.getByRole("button", { name: "그래도 등록" }));

    expect(inventoryRows()).toHaveLength(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  test("버린 재료와 다 쓴 재료를 각각 그 탭이 열린 화면으로 연다", () => {
    render(<InventoryScreen />);

    expect(screen.getByRole("link", { name: "버린 재료 보기" })).toHaveAttribute(
      "href",
      "/discarded"
    );
    expect(screen.getByRole("link", { name: "다 쓴 재료 보기" })).toHaveAttribute(
      "href",
      "/discarded?tab=used"
    );
  });
});

describe("장보기 목록", () => {
  test("다 쓴 재료는 같은 이름이 이미 목록에 있으면 한 번만 보인다", async () => {
    render(<InventoryScreen />);
    await register("두부", "2026-12-25");
    await register("두부", "2026-12-28");
    await click(screen.getByRole("button", { name: "그래도 등록" }));

    for (const button of screen.getAllByRole("button", { name: "두부 다 씀" })) {
      await click(button);
    }

    render(<ShoppingScreen />);
    const shopping = screen.getByRole("list", { name: "장보기 목록" });
    expect(within(shopping).getAllByRole("listitem")).toHaveLength(1);
  });

  test("장보기 목록에서 항목을 지울 수 있다", async () => {
    render(<InventoryScreen />);
    await register("두부", "2026-12-25");
    await register("양파", "2026-12-30");
    await click(screen.getByRole("button", { name: "두부 다 씀" }));
    await click(screen.getByRole("button", { name: "양파 다 씀" }));

    render(<ShoppingScreen />);
    await click(screen.getByRole("button", { name: "두부 지우기" }));

    const shopping = screen.getByRole("list", { name: "장보기 목록" });
    expect(
      within(shopping)
        .getAllByRole("listitem")
        .map((row) => row.textContent)
    ).toEqual([expect.stringContaining("양파")]);
  });
});

describe("저장", () => {
  test("등록한 재료와 장보기 목록은 앱을 다시 열어도 남는다", async () => {
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();
    const first = render(<InventoryScreen />);
    await register("두부", "2026-12-25");
    await register("양파", "2026-12-30");
    await click(screen.getByRole("button", { name: "양파 다 씀" }));
    first.unmount();

    // 다른 기기처럼: 같은 계정, 메모리가 비어 있는 새 스토어
    const accounts = (repo as ReturnType<typeof createFakeRepository>).fake.accounts;
    configureRefood(createFakeRepository({ accounts }));
    await loadRefood();
    render(<InventoryScreen />);
    render(<ShoppingScreen />);

    expect(inventoryRows().map((row) => row.dataset.name)).toEqual(["두부"]);
    const shopping = screen.getByRole("list", { name: "장보기 목록" });
    expect(within(shopping).getByText("양파")).toBeInTheDocument();
  });
});
