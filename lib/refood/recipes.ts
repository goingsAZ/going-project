import { MFDS_RECIPES } from "@/lib/refood/mfds-recipes";

export type RecipeIngredient = {
  name: string;
  /** Basic seasoning: assumed to be in the kitchen, never checked against inventory. */
  basic?: true;
};

export type Recipe = {
  id: string;
  name: string;
  spicy?: true;
  /** Set for recipes taken from the 식품안전나라 레시피 DB snapshot. */
  source?: "mfds";
  ingredients: RecipeIngredient[];
  steps: string[];
};

const B = (name: string): RecipeIngredient => ({ name, basic: true });
const I = (name: string): RecipeIngredient => ({ name });

/** Beginner-friendly Korean home dishes bundled with the app. */
export const RECIPES: Recipe[] = [
  {
    id: "soy-braised-tofu",
    name: "간장 두부조림",
    ingredients: [I("두부"), I("대파"), B("간장"), B("설탕"), B("다진마늘"), B("식용유")],
    steps: [
      "두부를 1cm 두께로 썰고 키친타월로 물기를 닦아요.",
      "기름 두른 팬에 두부를 앞뒤로 노릇하게 구워요.",
      "간장 3숟가락, 설탕 1숟가락, 다진마늘 1숟가락, 물 5숟가락을 섞어 부어요.",
      "중약불에서 양념이 졸아들 때까지 5분쯤 끓이고 송송 썬 대파를 올려요.",
    ],
  },
  {
    id: "rolled-omelette",
    name: "계란말이",
    ingredients: [I("계란"), I("대파"), I("당근"), B("소금"), B("식용유")],
    steps: [
      "계란 3개를 풀고 잘게 다진 대파와 당근, 소금 한 꼬집을 넣어 섞어요.",
      "약불로 달군 팬에 기름을 얇게 두르고 계란물을 반만 부어요.",
      "반쯤 익으면 끝에서부터 돌돌 말고, 남은 계란물을 부어 이어서 말아요.",
      "한 김 식힌 뒤 먹기 좋게 썰어요.",
    ],
  },
  {
    id: "steamed-egg",
    name: "계란찜",
    ingredients: [I("계란"), I("대파"), B("소금"), B("참기름")],
    steps: [
      "계란 3개에 물 150ml와 소금 한 꼬집을 넣고 잘 풀어요.",
      "뚝배기에 붓고 중약불에서 저어 가며 끓여요.",
      "몽글몽글해지면 대파를 올리고 뚜껑을 덮어 약불에서 3분 더 익혀요.",
      "참기름을 살짝 둘러 마무리해요.",
    ],
  },
  {
    id: "stir-fried-potato",
    name: "감자볶음",
    ingredients: [I("감자"), I("양파"), B("소금"), B("식용유"), B("깨")],
    steps: [
      "감자를 얇게 채 썰어 찬물에 10분 담가 전분을 빼요.",
      "양파도 채 썰어요.",
      "기름 두른 팬에 감자를 넣고 중불에서 볶다가 양파를 넣어요.",
      "감자가 투명해지면 소금으로 간하고 깨를 뿌려요.",
    ],
  },
  {
    id: "stir-fried-zucchini",
    name: "애호박볶음",
    ingredients: [I("애호박"), I("양파"), B("소금"), B("다진마늘"), B("식용유"), B("깨")],
    steps: [
      "애호박을 반달 모양으로 썰고 양파는 채 썰어요.",
      "기름 두른 팬에 다진마늘을 볶아 향을 내요.",
      "애호박과 양파를 넣고 중불에서 3분 볶아요.",
      "소금으로 간하고 깨를 뿌려요.",
    ],
  },
  {
    id: "spinach-namul",
    name: "시금치나물",
    ingredients: [I("시금치"), B("소금"), B("다진마늘"), B("참기름"), B("깨")],
    steps: [
      "시금치를 깨끗이 씻어요.",
      "끓는 물에 소금을 조금 넣고 시금치를 30초만 데쳐요.",
      "찬물에 헹궈 물기를 꼭 짜요.",
      "소금, 다진마늘, 참기름, 깨를 넣고 조물조물 무쳐요.",
    ],
  },
  {
    id: "bean-sprout-namul",
    name: "콩나물무침",
    ingredients: [I("콩나물"), I("대파"), B("소금"), B("다진마늘"), B("참기름"), B("깨")],
    steps: [
      "콩나물을 씻어 냄비에 물 한 컵과 함께 넣고 뚜껑을 덮어 5분 삶아요.",
      "건져서 한 김 식혀요.",
      "송송 썬 대파, 소금, 다진마늘, 참기름, 깨를 넣고 무쳐요.",
    ],
  },
  {
    id: "stir-fried-fishcake",
    name: "어묵볶음",
    ingredients: [I("어묵"), I("양파"), B("간장"), B("설탕"), B("식용유")],
    steps: [
      "어묵과 양파를 한입 크기로 썰어요.",
      "기름 두른 팬에 양파를 먼저 볶아요.",
      "어묵을 넣고 간장 2숟가락, 설탕 1숟가락, 물 3숟가락을 넣어 2분 볶아요.",
    ],
  },
  {
    id: "sausage-veggie",
    name: "소시지 야채볶음",
    ingredients: [I("소시지"), I("양파"), I("당근"), B("케첩"), B("식용유")],
    steps: [
      "소시지에 칼집을 내고, 양파와 당근은 한입 크기로 썰어요.",
      "기름 두른 팬에 당근, 양파 순서로 볶아요.",
      "소시지를 넣고 2분 더 볶아요.",
      "케첩 3숟가락을 넣고 골고루 섞어요.",
    ],
  },
  {
    id: "kimchi-fried-rice",
    name: "김치볶음밥",
    spicy: true,
    ingredients: [I("김치"), I("계란"), I("대파"), B("식용유"), B("설탕"), B("참기름")],
    steps: [
      "김치를 잘게 썰고 대파는 송송 썰어요.",
      "기름 두른 팬에 대파를 볶아 파기름을 내요.",
      "김치와 설탕 반 숟가락을 넣고 3분 볶아요.",
      "밥 한 공기를 넣고 골고루 볶은 뒤 참기름을 둘러요.",
      "계란 프라이를 올려요.",
    ],
  },
  {
    id: "kimchi-stew",
    name: "김치찌개",
    spicy: true,
    ingredients: [I("김치"), I("돼지고기"), I("두부"), I("대파"), B("고춧가루"), B("다진마늘")],
    steps: [
      "냄비에 돼지고기와 김치를 넣고 중불에서 5분 볶아요.",
      "물 500ml, 고춧가루 1숟가락, 다진마늘 1숟가락을 넣고 끓여요.",
      "끓어오르면 두부를 썰어 넣고 10분 더 끓여요.",
      "대파를 넣고 불을 꺼요.",
    ],
  },
  {
    id: "soybean-paste-stew",
    name: "된장찌개",
    ingredients: [I("두부"), I("애호박"), I("양파"), I("감자"), B("된장"), B("다진마늘")],
    steps: [
      "감자, 애호박, 양파, 두부를 깍둑 썰어요.",
      "물 500ml에 된장 2숟가락을 풀고 감자를 넣어 끓여요.",
      "감자가 반쯤 익으면 애호박, 양파, 다진마늘을 넣어요.",
      "두부를 넣고 5분 더 끓여요.",
    ],
  },
  {
    id: "beef-radish-soup",
    name: "소고기무국",
    ingredients: [I("소고기"), I("무"), I("대파"), B("간장"), B("다진마늘"), B("참기름")],
    steps: [
      "무를 얇게 나박 썰어요.",
      "냄비에 참기름을 두르고 소고기와 무를 3분 볶아요.",
      "물 800ml를 붓고 15분 끓여요.",
      "간장과 다진마늘로 간하고 대파를 넣어요.",
    ],
  },
  {
    id: "seaweed-soup",
    name: "소고기미역국",
    ingredients: [I("미역"), I("소고기"), B("간장"), B("참기름"), B("다진마늘")],
    steps: [
      "마른 미역을 찬물에 20분 불리고 먹기 좋게 잘라요.",
      "냄비에 참기름을 두르고 소고기와 미역을 3분 볶아요.",
      "물 1L를 붓고 20분 끓여요.",
      "간장과 다진마늘로 간해요.",
    ],
  },
  {
    id: "spicy-pork",
    name: "제육볶음",
    spicy: true,
    ingredients: [I("돼지고기"), I("양파"), I("대파"), B("고추장"), B("고춧가루"), B("간장"), B("설탕"), B("다진마늘")],
    steps: [
      "고추장 2숟가락, 고춧가루 1숟가락, 간장 1숟가락, 설탕 1숟가락, 다진마늘 1숟가락을 섞어 양념을 만들어요.",
      "돼지고기에 양념을 버무려 10분 재워요.",
      "팬에 고기를 넣고 중불에서 볶다가 양파와 대파를 넣어요.",
      "고기가 다 익으면 불을 꺼요.",
    ],
  },
  {
    id: "bulgogi",
    name: "간장불고기",
    ingredients: [I("소고기"), I("양파"), I("대파"), B("간장"), B("설탕"), B("다진마늘"), B("참기름")],
    steps: [
      "간장 3숟가락, 설탕 1숟가락, 다진마늘 1숟가락, 참기름 1숟가락을 섞어요.",
      "소고기에 양념을 버무려 15분 재워요.",
      "팬에 고기와 채 썬 양파를 넣고 중불에서 볶아요.",
      "대파를 넣고 1분 더 볶아요.",
    ],
  },
  {
    id: "spicy-braised-chicken",
    name: "닭볶음탕",
    spicy: true,
    ingredients: [I("닭고기"), I("감자"), I("당근"), I("양파"), B("고추장"), B("고춧가루"), B("간장"), B("설탕")],
    steps: [
      "닭고기를 끓는 물에 한 번 데쳐 헹궈요.",
      "감자, 당근, 양파를 큼직하게 썰어요.",
      "냄비에 닭과 물 500ml, 고추장 2숟가락, 고춧가루 1숟가락, 간장 2숟가락, 설탕 1숟가락을 넣고 끓여요.",
      "감자와 당근을 넣고 20분, 양파를 넣고 5분 더 끓여요.",
    ],
  },
  {
    id: "soy-braised-chicken",
    name: "간장 닭조림",
    ingredients: [I("닭고기"), I("감자"), I("양파"), B("간장"), B("설탕"), B("다진마늘")],
    steps: [
      "닭고기를 끓는 물에 한 번 데쳐 헹궈요.",
      "냄비에 닭과 물 400ml, 간장 4숟가락, 설탕 2숟가락, 다진마늘 1숟가락을 넣고 끓여요.",
      "감자를 넣고 중불에서 20분 졸여요.",
      "양파를 넣고 국물이 자작해질 때까지 더 졸여요.",
    ],
  },
  {
    id: "tuna-mayo-bowl",
    name: "참치마요덮밥",
    ingredients: [I("참치캔"), I("양파"), I("김"), B("마요네즈"), B("간장")],
    steps: [
      "참치캔의 기름을 따라 내요.",
      "양파를 잘게 다져 참치, 마요네즈 2숟가락, 간장 반 숟가락과 섞어요.",
      "밥 위에 올리고 김을 잘게 부숴 뿌려요.",
    ],
  },
  {
    id: "ham-egg-fried-rice",
    name: "햄 계란볶음밥",
    ingredients: [I("햄"), I("계란"), I("양파"), I("당근"), B("소금"), B("식용유")],
    steps: [
      "햄, 양파, 당근을 잘게 다져요.",
      "기름 두른 팬에 채소와 햄을 볶아요.",
      "한쪽으로 밀고 계란을 풀어 스크램블을 만들어요.",
      "밥 한 공기를 넣고 함께 볶은 뒤 소금으로 간해요.",
    ],
  },
  {
    id: "chive-pancake",
    name: "부추전",
    ingredients: [I("부추"), I("양파"), B("부침가루"), B("식용유"), B("간장")],
    steps: [
      "부추를 5cm 길이로 자르고 양파는 채 썰어요.",
      "부침가루 1컵에 물 1컵을 섞어 반죽을 만들고 채소를 넣어요.",
      "기름 넉넉히 두른 팬에 얇게 펴서 앞뒤로 노릇하게 부쳐요.",
      "간장을 찍어 먹어요.",
    ],
  },
  {
    id: "potato-pancake",
    name: "감자채전",
    ingredients: [I("감자"), B("부침가루"), B("소금"), B("식용유")],
    steps: [
      "감자를 얇게 채 썰어요. 물에 헹구지 않아요.",
      "부침가루 2숟가락과 소금 한 꼬집을 넣고 섞어요.",
      "기름 두른 팬에 얇게 펴서 중불에서 앞뒤로 바삭하게 부쳐요.",
    ],
  },
  {
    id: "cucumber-salad",
    name: "오이무침",
    spicy: true,
    ingredients: [I("오이"), I("양파"), B("고춧가루"), B("식초"), B("설탕"), B("소금")],
    steps: [
      "오이를 얇게 썰어 소금에 10분 절이고 물기를 짜요.",
      "양파를 채 썰어요.",
      "고춧가루 1숟가락, 식초 1숟가락, 설탕 반 숟가락을 넣고 무쳐요.",
    ],
  },
  {
    id: "tteokbokki",
    name: "떡볶이",
    spicy: true,
    ingredients: [I("떡"), I("어묵"), I("대파"), B("고추장"), B("설탕"), B("고춧가루")],
    steps: [
      "떡은 물에 헹구고 어묵과 대파는 먹기 좋게 썰어요.",
      "물 400ml에 고추장 2숟가락, 설탕 1숟가락, 고춧가루 반 숟가락을 풀어 끓여요.",
      "떡과 어묵을 넣고 저어 가며 7분 끓여요.",
      "대파를 넣고 1분 더 끓여요.",
    ],
  },
  {
    id: "soy-tteokbokki",
    name: "간장떡볶이",
    ingredients: [I("떡"), I("어묵"), I("양파"), B("간장"), B("설탕"), B("식용유")],
    steps: [
      "떡은 물에 헹구고 어묵과 양파는 먹기 좋게 썰어요.",
      "기름 두른 팬에 양파와 어묵을 볶아요.",
      "떡과 간장 2숟가락, 설탕 1숟가락, 물 4숟가락을 넣고 떡이 말랑해질 때까지 볶아요.",
    ],
  },
  {
    id: "stir-fried-mushroom",
    name: "버섯볶음",
    ingredients: [I("버섯"), I("양파"), B("굴소스"), B("식용유")],
    steps: [
      "버섯을 먹기 좋게 찢고 양파는 채 썰어요.",
      "기름 두른 팬에 양파를 볶다가 버섯을 넣어요.",
      "버섯이 숨이 죽으면 굴소스 1숟가락을 넣고 1분 더 볶아요.",
    ],
  },
  {
    id: "shrimp-fried-rice",
    name: "새우볶음밥",
    ingredients: [I("새우"), I("계란"), I("대파"), B("소금"), B("식용유")],
    steps: [
      "대파를 송송 썰고 새우는 해동해 물기를 닦아요.",
      "기름 두른 팬에 대파를 볶다가 새우를 넣어 익혀요.",
      "계란을 풀어 넣고 스크램블을 만들어요.",
      "밥 한 공기를 넣고 볶은 뒤 소금으로 간해요.",
    ],
  },
];

/** Ingredient names that recipes match on, offered as suggestions when registering. */
export const INGREDIENT_SUGGESTIONS: string[] = [
  ...new Set(
    [...RECIPES, ...MFDS_RECIPES].flatMap((recipe) =>
      recipe.ingredients.filter((item) => !item.basic).map((item) => item.name)
    )
  ),
].sort((a, b) => a.localeCompare(b, "ko"));

/**
 * Bundled recipes, then the 식품안전나라 snapshot, then the ones this account
 * added, without the ones it deleted.
 */
export function allRecipes(custom: Recipe[] = [], deleted: string[] = []): Recipe[] {
  const gone = new Set(deleted);
  return [...RECIPES, ...MFDS_RECIPES, ...custom].filter((recipe) => !gone.has(recipe.id));
}

export function findRecipe(
  id: string,
  custom: Recipe[] = [],
  deleted: string[] = []
): Recipe | undefined {
  return allRecipes(custom, deleted).find((recipe) => recipe.id === id);
}
