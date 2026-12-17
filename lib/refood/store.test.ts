import { beforeEach, describe, expect, test } from "vitest";

import { createFakeRepository } from "@/lib/refood/fake-repository";
import {
  STORAGE_KEY,
  configureRefood,
  forgetRefood,
  importDeviceRecords,
  loadRefood,
  skipImport,
  updateRefood,
  useRefoodView,
} from "@/lib/refood/store";
import { addIngredient, emptyState, type RefoodState } from "@/lib/refood/state";
import { renderHook, act } from "@testing-library/react";

const TODAY = "2026-12-17";
const add = (name: string) => (state: RefoodState) =>
  addIngredient(state, { name, expiresOn: "2026-12-25" }, TODAY);

function names(repo: ReturnType<typeof createFakeRepository>, user = "user-1") {
  return repo.fake.accounts.get(user)?.state.inventory.map((i) => i.name);
}

function deviceRecords() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(add("두부")(emptyState()))
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe("계정에 저장", () => {
  test("등록한 재료가 계정에 저장되고, 다른 기기에서 불러와도 보인다", async () => {
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();

    expect(await updateRefood(add("계란"))).toBe(true);
    expect(names(repo)).toEqual(["계란"]);

    // 다른 기기: 같은 계정, 메모리가 비어 있는 새 스토어
    configureRefood(createFakeRepository({ accounts: repo.fake.accounts }));
    await loadRefood();
    const { result } = renderHook(() => useRefoodView());
    expect(result.current.state?.inventory.map((i) => i.name)).toEqual(["계란"]);
  });

  test("두 계정의 데이터는 서로 섞이지 않는다", async () => {
    const accounts = new Map();
    const a = createFakeRepository({ userId: "a", accounts });
    configureRefood(a);
    await loadRefood();
    await updateRefood(add("계란"));

    const b = createFakeRepository({ userId: "b", accounts });
    configureRefood(b);
    await loadRefood();
    const { result } = renderHook(() => useRefoodView());
    expect(result.current.state?.inventory).toEqual([]);
    expect(names(b, "a")).toEqual(["계란"]);
  });

  test("계정이 바뀌면 이전 계정의 데이터를 화면에 남기지 않는다", async () => {
    const accounts = new Map();
    const repo = createFakeRepository({ userId: "a", accounts });
    configureRefood(repo);
    await loadRefood();
    await updateRefood(add("계란"));

    repo.fake.userId = "b";
    await loadRefood();
    const { result } = renderHook(() => useRefoodView());
    expect(result.current.state?.inventory).toEqual([]);
  });

  test("저장에 실패하면 화면 상태는 그대로이고 실패 안내가 남는다", async () => {
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();
    await updateRefood(add("계란"));

    repo.fake.failNext = 1;
    expect(await updateRefood(add("두부"))).toBe(false);

    const { result } = renderHook(() => useRefoodView());
    expect(result.current.state?.inventory.map((i) => i.name)).toEqual(["계란"]);
    expect(result.current.saveError).toMatch(/저장하지 못했어요/);
    expect(names(repo)).toEqual(["계란"]);

    expect(await updateRefood(add("두부"))).toBe(true);
    expect(renderHook(() => useRefoodView()).result.current.saveError).toBeNull();
  });

  test("다른 기기가 먼저 저장했어도 그 위에 변경을 다시 적용해 잃지 않는다", async () => {
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();
    await updateRefood(add("계란"));

    // 다른 기기가 두부를 먼저 저장
    const other = createFakeRepository({ accounts: repo.fake.accounts });
    const latest = (await other.load())!;
    await other.save(add("두부")(latest.state), latest.revision);

    expect(await updateRefood(add("대파"))).toBe(true);
    expect(names(repo)).toEqual(["계란", "두부", "대파"]);
  });

  test("연달아 저장해도 서로 충돌하지 않고 모두 남는다", async () => {
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();

    await Promise.all([updateRefood(add("계란")), updateRefood(add("두부"))]);
    expect(names(repo)).toEqual(["계란", "두부"]);
  });
});

describe("기기 기록 가져오기", () => {
  test("계정이 비어 있고 기기에 기록이 있으면 가져올지 묻는다", async () => {
    deviceRecords();
    configureRefood(createFakeRepository());
    await loadRefood();

    expect(renderHook(() => useRefoodView()).result.current.status.kind).toBe(
      "needs-import"
    );
  });

  test("기기에 기록이 없으면 묻지 않는다", async () => {
    configureRefood(createFakeRepository());
    await loadRefood();

    expect(renderHook(() => useRefoodView()).result.current.status.kind).toBe("ready");
  });

  test("가져오면 기기 기록이 계정에 저장되고 localStorage는 그대로 둔다", async () => {
    deviceRecords();
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();
    const before = localStorage.getItem(STORAGE_KEY);

    expect(await importDeviceRecords()).toBe(true);

    expect(names(repo)).toEqual(["두부"]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
    expect(renderHook(() => useRefoodView()).result.current.status.kind).toBe("ready");
  });

  test("가져오지 않으면 빈 계정으로 시작하고 다시 묻지 않는다", async () => {
    deviceRecords();
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();

    expect(await skipImport()).toBe(true);
    expect(names(repo)).toEqual([]);

    await loadRefood();
    expect(renderHook(() => useRefoodView()).result.current.status.kind).toBe("ready");
  });

  test("계정에 데이터가 이미 있으면 묻지 않고 기기 기록으로 덮어쓰지 않는다", async () => {
    deviceRecords();
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();
    await skipImport();
    await updateRefood(add("계란"));

    configureRefood(createFakeRepository({ accounts: repo.fake.accounts }));
    await loadRefood();

    const view = renderHook(() => useRefoodView()).result.current;
    expect(view.status.kind).toBe("ready");
    expect(view.state?.inventory.map((i) => i.name)).toEqual(["계란"]);
  });

  test("가져오기가 실패하면 계정에 아무것도 남지 않고 다시 시도할 수 있다", async () => {
    deviceRecords();
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();

    repo.fake.failNext = 1;
    expect(await importDeviceRecords()).toBe(false);
    expect(repo.fake.accounts.size).toBe(0);
    const view = renderHook(() => useRefoodView()).result.current;
    expect(view.status.kind).toBe("needs-import");
    expect(view.saveError).not.toBeNull();

    expect(await importDeviceRecords()).toBe(true);
    expect(names(repo)).toEqual(["두부"]);
  });

  test("두 기기에서 동시에 가져와도 먼저 저장된 쪽이 남는다", async () => {
    deviceRecords();
    const repo = createFakeRepository();
    configureRefood(repo);
    await loadRefood();
    // 그 사이 다른 기기가 계정을 먼저 채움
    await createFakeRepository({ accounts: repo.fake.accounts }).create(
      add("계란")(emptyState())
    );

    expect(await importDeviceRecords()).toBe(true);
    expect(names(repo)).toEqual(["계란"]);
  });
});

describe("로그인 상태", () => {
  test("로그인하지 않았으면 불러오지 못하고 로그인이 필요하다고 알린다", async () => {
    configureRefood(createFakeRepository({ userId: null }));
    await loadRefood();

    const view = renderHook(() => useRefoodView()).result.current;
    expect(view.status).toEqual({ kind: "error", message: "로그인이 필요해요." });
    expect(view.state).toBeNull();
  });

  test("로그아웃하면 불러온 데이터를 지운다", async () => {
    configureRefood(createFakeRepository());
    await loadRefood();
    await updateRefood(add("계란"));

    act(() => forgetRefood());
    expect(renderHook(() => useRefoodView()).result.current.state).toBeNull();
  });
});
