import { describe, expect, test } from "vitest";

import {
  buildCatalog,
  convertRow,
  removedIds,
  type RawRecipeRow,
} from "@/lib/refood/catalog";

/** 식품안전나라 응답의 실제 모양을 따른 행. 단계는 MANUAL01.. 순서로 채운다. */
function row(overrides: {
  seq?: string;
  name?: string;
  category?: string;
  parts: string;
  steps?: string[];
}): RawRecipeRow {
  const result: RawRecipeRow = {
    RCP_SEQ: overrides.seq ?? "28",
    RCP_NM: overrides.name ?? "새우 두부 계란찜",
    RCP_PAT2: overrides.category ?? "반찬",
    RCP_PARTS_DTLS: overrides.parts,
  };
  const steps = overrides.steps ?? ["1. 재료를 손질한다.a", "2. 찜기에 찐다.b"];
  for (let index = 1; index <= 20; index++) {
    result[`MANUAL${String(index).padStart(2, "0")}`] = steps[index - 1] ?? "";
  }
  return result;
}

const SHRIMP_TOFU_EGG = row({
  parts:
    "새우두부계란찜\n연두부 75g(3/4모), 칵테일새우 20g(5마리), 달걀 30g(1/2개), 생크림 13g(1큰술), 설탕 5g(1작은술), 무염버터 5g(1작은술)\n고명\n시금치 10g(3줄기)",
  steps: [
    "1. 손질된 새우를 끓는 물에 데쳐 건진다.a",
    "2. 연두부, 달걀, 생크림, 설탕에 녹인 무염버터를\n믹서에 넣고 간다.b",
    "3. 시금치를 뿌리고 찜기에 10분 정도 찐다.c",
  ],
});

describe("식품안전나라 행을 레시피로 정리", () => {
  test("재료 문장에서 이름만 뽑고 같은 재료는 앱의 이름으로 맞춘다", () => {
    const recipe = convertRow(SHRIMP_TOFU_EGG);

    expect(recipe?.ingredients).toEqual([
      { name: "두부" },
      { name: "새우" },
      { name: "계란" },
      { name: "생크림" },
      { name: "설탕", basic: true },
      { name: "버터", basic: true },
      { name: "시금치" },
    ]);
  });

  test("이름은 공백을 정리하고 식별자는 일련번호로 정해진다", () => {
    const recipe = convertRow({ ...SHRIMP_TOFU_EGG, RCP_NM: "새우  두부 계란찜 " });

    expect(recipe?.id).toBe("mfds-28");
    expect(recipe?.name).toBe("새우 두부 계란찜");
  });

  test("조리 순서는 번호와 끝의 표식 글자를 떼고 줄바꿈을 공백으로 잇는다", () => {
    const recipe = convertRow(SHRIMP_TOFU_EGG);

    expect(recipe?.steps).toEqual([
      "손질된 새우를 끓는 물에 데쳐 건진다.",
      "연두부, 달걀, 생크림, 설탕에 녹인 무염버터를 믹서에 넣고 간다.",
      "시금치를 뿌리고 찜기에 10분 정도 찐다.",
    ]);
  });

  test("출처가 식품안전나라 레시피임을 남긴다", () => {
    expect(convertRow(SHRIMP_TOFU_EGG)?.source).toBe("mfds");
  });

  test("구역 이름 줄과 ●양념장 : 같은 머리말은 재료로 치지 않는다", () => {
    const recipe = convertRow(
      row({
        name: "방울토마토 소박이",
        parts:
          "●방울토마토 소박이 : \n방울토마토 150g(5개), 양파 10g(3×1cm), 부추 10g(5줄기)\n●양념장 : \n고춧가루 4g(1작은술), 멸치액젓 3g(2/3작은술), 다진 마늘 2.5g(1/2쪽), 통깨 약간",
      })
    );

    expect(recipe?.ingredients.map((item) => item.name)).toEqual([
      "방울토마토",
      "양파",
      "부추",
      "고춧가루",
      "액젓",
      "다진마늘",
      "깨",
    ]);
  });

  test("[1인분] 표기와 '재료' 머리말, 괄호 속 쉼표를 처리한다", () => {
    const recipe = convertRow(
      row({
        name: "바나나크림파스타",
        parts: "[1인분]재료 바나나(150g), 저염베이컨(46g, 3장), 마늘(10g), 양파(20g)",
      })
    );

    expect(recipe?.ingredients.map((item) => item.name)).toEqual([
      "바나나",
      "베이컨",
      "다진마늘",
      "양파",
    ]);
  });

  test("물은 재료로 치지 않는다", () => {
    const recipe = convertRow(row({ parts: "두부 100g, 물 200ml" }));

    expect(recipe?.ingredients).toEqual([{ name: "두부" }]);
  });

  test("매운 양념이나 고추가 들어가면 매운맛으로 표시한다", () => {
    const spicy = convertRow(row({ parts: "두부 100g, 고춧가루 2g" }));
    const mild = convertRow(row({ parts: "두부 100g, 소금 1g" }));

    expect(spicy?.spicy).toBe(true);
    expect(mild?.spicy).toBeUndefined();
  });

  test("장식으로 쓰는 홍고추·청고추만 있으면 매운맛으로 표시하지 않는다", () => {
    const garnish = convertRow(row({ parts: "두부 100g, 홍고추 1개, 청고추 1개" }));

    expect(garnish?.ingredients.map((item) => item.name)).toEqual(["두부", "고추"]);
    expect(garnish?.spicy).toBeUndefined();
  });

  test("청양고추나 고추장이 들어가면 매운맛으로 표시한다", () => {
    const hotPepper = convertRow(row({ parts: "두부 100g, 청양고추 1개" }));
    const paste = convertRow(row({ parts: "두부 100g, 고추장 1큰술" }));

    expect(hotPepper?.spicy).toBe(true);
    expect(paste?.spicy).toBe(true);
  });

  test("이름을 알 수 없는 재료가 하나라도 있으면 담지 않는다", () => {
    const recipe = convertRow(row({ parts: "두부 100g, 정체불명열매 20g" }));

    expect(recipe).toBeNull();
  });

  test("요리 종류가 반찬, 국&찌개, 일품, 밥이 아니면 담지 않는다", () => {
    const dessert = convertRow(row({ category: "후식", parts: "두부 100g" }));
    const other = convertRow(row({ category: "기타", parts: "두부 100g" }));
    const soup = convertRow(row({ category: "국&찌개", parts: "두부 100g" }));

    expect(dessert).toBeNull();
    expect(other).toBeNull();
    expect(soup).not.toBeNull();
  });

  test("기본양념을 뺀 재료가 7개이면 담지 않고 6개까지는 담는다", () => {
    const six = convertRow(
      row({ parts: "두부 1모, 양파 1개, 당근 1개, 감자 1개, 대파 1대, 계란 1개, 소금 1g" })
    );
    const seven = convertRow(
      row({ parts: "두부 1모, 양파 1개, 당근 1개, 감자 1개, 대파 1대, 계란 1개, 오이 1개, 소금 1g" })
    );

    expect(six).not.toBeNull();
    expect(seven).toBeNull();
  });

  test("조리 단계가 7개이면 담지 않고 6개까지는 담는다", () => {
    const steps = (count: number) =>
      Array.from({ length: count }, (_, index) => `${index + 1}. 단계 ${index + 1}.`);

    expect(convertRow(row({ parts: "두부 100g", steps: steps(6) }))).not.toBeNull();
    expect(convertRow(row({ parts: "두부 100g", steps: steps(7) }))).toBeNull();
  });

  test("조리 순서에 깨진 글자(?)가 있으면 담지 않는다", () => {
    const broken = convertRow(
      row({
        parts: "양배추 1/4통, 돼지고기 100g",
        steps: ["1. 양배추 위에 ?을 넣고 돌돌 만다.", "2. 한 번 더 찐다."],
      })
    );
    const times = convertRow(
      row({ parts: "감자 1개", steps: ["1. 감자는 2cm ? 2cm 크기로 썬다."] })
    );

    expect(broken).toBeNull();
    expect(times).toBeNull();
  });

  test("마지막 조리 단계가 문장 중간에서 끊기면 담지 않는다", () => {
    const cut = convertRow(
      row({
        parts: "콩나물 100g",
        steps: ["1. 콩나물을 삶는다.", "2. 소금 간을 하고 마지막에 부추를 넣고"],
      })
    );
    const finished = convertRow(
      row({
        parts: "콩나물 100g",
        steps: ["1. 콩나물을 삶는다.", "2. 소금 간을 하고 그릇에 담는다"],
      })
    );

    expect(cut).toBeNull();
    expect(finished).not.toBeNull();
  });

  test("기본양념뿐이거나 조리 순서가 없으면 담지 않는다", () => {
    expect(convertRow(row({ parts: "소금 1g, 설탕 1g" }))).toBeNull();
    expect(convertRow(row({ parts: "두부 100g", steps: [] }))).toBeNull();
  });
});

describe("레시피 목록 만들기", () => {
  test("내장 레시피와 이름이 같으면 내장 쪽을 남기고 DB 쪽은 뺀다", () => {
    const catalog = buildCatalog(
      [
        row({ seq: "1", name: "계란찜", parts: "계란 3개" }),
        row({ seq: "2", name: "두부전", parts: "두부 1모" }),
      ],
      ["계란찜"]
    );

    expect(catalog.map((recipe) => recipe.name)).toEqual(["두부전"]);
  });

  test("DB 안에서 이름이 겹치면 일련번호가 앞선 것만 남기고 일련번호 순으로 정렬한다", () => {
    const catalog = buildCatalog(
      [
        row({ seq: "30", name: "두부전", parts: "두부 1모" }),
        row({ seq: "5", name: "두부전", parts: "두부 2모" }),
        row({ seq: "7", name: "감자전", parts: "감자 1개" }),
      ],
      []
    );

    expect(catalog.map((recipe) => recipe.id)).toEqual(["mfds-5", "mfds-7"]);
  });

  test("같은 입력으로 다시 만들면 식별자가 같다", () => {
    const rows = [row({ seq: "7", name: "감자전", parts: "감자 1개" })];

    expect(buildCatalog(rows, []).map((r) => r.id)).toEqual(
      buildCatalog([...rows].reverse(), []).map((r) => r.id)
    );
  });
});

describe("스냅샷을 다시 만들 때 사라지는 레시피", () => {
  const recipe = (id: string) => ({ id, name: id, ingredients: [], steps: [] });

  test("이전 스냅샷에 있던 식별자가 새 스냅샷에 없으면 알려 준다", () => {
    const previous = [recipe("mfds-1"), recipe("mfds-2"), recipe("mfds-3")];
    const next = [recipe("mfds-1"), recipe("mfds-3"), recipe("mfds-9")];

    expect(removedIds(previous, next)).toEqual(["mfds-2"]);
  });

  test("식별자가 하나도 사라지지 않으면 빈 목록이다", () => {
    const previous = [recipe("mfds-1")];

    expect(removedIds(previous, [recipe("mfds-1"), recipe("mfds-2")])).toEqual([]);
  });
});
