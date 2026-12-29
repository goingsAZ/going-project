import { describe, expect, test } from "vitest";

import {
  addMember,
  currentMembers,
  emptyState,
  familyMembers,
  memberNameError,
  recordMeal,
  removeMember,
  renameMember,
  type MealRecord,
  type RefoodState,
} from "@/lib/refood/state";

const names = (state: RefoodState) => currentMembers(state).map((member) => member.name);

/** A meal saved before family members could be set: reactions keyed by the old fixed names. */
function legacyMeal(reactions: Record<string, "liked" | "disliked" | "none">): MealRecord {
  return {
    id: "old-meal",
    date: "2026-12-01",
    recipeName: "계란찜",
    comment: "",
    reactions,
    usedUp: [],
  };
}

function withMembers(...memberNames: string[]): RefoodState {
  return memberNames.reduce((state, name) => addMember(state, name), emptyState());
}

describe("식구 목록", () => {
  test("식구를 정한 적이 없고 식사 기록도 없는 계정은 빈 목록이다", () => {
    expect(familyMembers(emptyState())).toEqual([]);
  });

  test("식사 기록만 있는 예전 계정은 가족1~가족4로 채워지고 예전 반응과 차례로 이어진다", () => {
    // jsonb 저장은 키 순서를 바꾸므로 일부러 뒤섞인 순서로 둔다.
    const state: RefoodState = {
      ...emptyState(),
      meals: [legacyMeal({ 인: "liked", 하: "disliked", 형: "none", 희: "liked" })],
    };

    const members = familyMembers(state);
    expect(members.map((member) => member.name)).toEqual(["가족1", "가족2", "가족3", "가족4"]);
    const reactionOf = (name: string) =>
      state.meals[0].reactions[members.find((member) => member.name === name)!.id];
    expect(reactionOf("가족1")).toBe("liked"); // 인
    expect(reactionOf("가족2")).toBe("none"); // 형
    expect(reactionOf("가족3")).toBe("liked"); // 희
    expect(reactionOf("가족4")).toBe("disliked"); // 하
  });

  test("식구 없이 식사만 기록한 새 계정은 계속 빈 목록이다", () => {
    const state = recordMeal(
      emptyState(),
      { date: "2026-12-10", recipeName: "계란찜", comment: "", reactions: {}, usedUp: [] },
      "2026-12-10"
    );

    expect(familyMembers(state)).toEqual([]);
  });

  test("예전 계정에서 식구를 바꾸면 채워진 목록 위에 저장된다", () => {
    const state: RefoodState = { ...emptyState(), meals: [legacyMeal({ 인: "liked" })] };
    const first = familyMembers(state)[0];

    const renamed = renameMember(state, first.id, "남편");

    expect(names(renamed)).toEqual(["남편", "가족2", "가족3", "가족4"]);
    expect(renamed.meals[0].reactions[currentMembers(renamed)[0].id]).toBe("liked");
  });

  test("추가한 순서대로 보이고 이름의 앞뒤 공백은 뺀다", () => {
    expect(names(withMembers(" 아빠 ", "첫째"))).toEqual(["아빠", "첫째"]);
  });

  test("빈 이름, 10자를 넘는 이름, 이미 있는 이름은 이유를 알려 준다", () => {
    const state = withMembers("아빠");

    expect(memberNameError(state, "   ")).toBe("이름을 입력해 주세요.");
    expect(memberNameError(state, "가".repeat(11))).toBe("이름은 10자까지 쓸 수 있어요.");
    expect(memberNameError(state, "가".repeat(10))).toBeNull();
    expect(memberNameError(state, " 아빠")).toBe("이미 있는 식구예요.");
  });

  test("이름을 그대로 두고 다시 저장하는 것은 중복이 아니다", () => {
    const state = withMembers("아빠");
    const id = currentMembers(state)[0].id;

    expect(memberNameError(state, "아빠", id)).toBeNull();
  });

  test("식구가 10명이면 더 추가할 수 없다", () => {
    const full = withMembers(...Array.from({ length: 10 }, (_, i) => `식구${i + 1}`));

    expect(memberNameError(full, "하나 더")).toBe("식구는 10명까지 둘 수 있어요.");
    expect(currentMembers(addMember(full, "하나 더"))).toHaveLength(10);
  });

  test("이름을 바꿔도 같은 식구라 지난 반응이 이어진다", () => {
    let state = withMembers("아빠");
    const id = currentMembers(state)[0].id;
    state = recordMeal(
      state,
      { date: "2026-12-10", recipeName: "계란찜", comment: "", reactions: { [id]: "liked" }, usedUp: [] },
      "2026-12-10"
    );

    state = renameMember(state, id, "남편");

    expect(familyMembers(state)).toEqual([{ id, name: "남편" }]);
    expect(state.meals[0].reactions[id]).toBe("liked");
  });

  test("뺀 식구는 현재 목록에서 빠지지만 뺀 시점의 이름으로 남는다", () => {
    let state = withMembers("아빠", "첫째");
    const dad = currentMembers(state)[0];

    state = removeMember(state, dad.id);

    expect(names(state)).toEqual(["첫째"]);
    expect(familyMembers(state).find((member) => member.id === dad.id)?.name).toBe("아빠");
  });

  test("뺀 식구와 같은 이름으로 다시 추가하면 새 식구다", () => {
    let state = withMembers("아빠");
    const old = currentMembers(state)[0];
    state = removeMember(state, old.id);

    expect(memberNameError(state, "아빠")).toBeNull();
    state = addMember(state, "아빠");

    const again = currentMembers(state)[0];
    expect(again.name).toBe("아빠");
    expect(again.id).not.toBe(old.id);
  });
});
