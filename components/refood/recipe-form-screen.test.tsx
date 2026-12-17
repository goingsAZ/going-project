import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { RecipeFormScreen } from "@/components/refood/recipe-form-screen";
import { RecommendScreen } from "@/components/refood/recommend-screen";
import { RecordScreen } from "@/components/refood/record-screen";
import { createFakeRepository } from "@/lib/refood/fake-repository";
import { addIngredient } from "@/lib/refood/state";
import { configureRefood, loadRefood, updateRefood } from "@/lib/refood/store";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const repo = createFakeRepository();

function savedState() {
  return repo.fake.accounts.get("user-1")!.state;
}

beforeEach(async () => {
  localStorage.clear();
  repo.fake.accounts.clear();
  configureRefood(repo);
  await loadRefood();
  push.mockReset();
});

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "메뉴 저장" }));
  });
}

describe("내 메뉴 추가", () => {
  test("이름, 재료, 조리 순서를 적어 저장하면 계정에 남고 추천 화면으로 돌아간다", async () => {
    render(<RecipeFormScreen />);

    type("메뉴 이름", "  두부김치 ");
    fireEvent.click(screen.getByRole("checkbox", { name: "매운 메뉴예요" }));
    type("재료 1 이름", "두부");
    fireEvent.click(screen.getByRole("button", { name: "재료 추가" }));
    type("재료 2 이름", "김치");
    fireEvent.click(screen.getByRole("button", { name: "재료 추가" }));
    type("재료 3 이름", "참기름");
    fireEvent.click(screen.getByRole("checkbox", { name: "재료 3 기본양념" }));
    type("조리 순서", "김치를 볶아요.\n\n두부를 데쳐 곁들여요. ");
    await submit();

    const [recipe] = savedState().customRecipes;
    expect(recipe).toMatchObject({
      name: "두부김치",
      spicy: true,
      ingredients: [
        { name: "두부" },
        { name: "김치" },
        { name: "참기름", basic: true },
      ],
      steps: ["김치를 볶아요.", "두부를 데쳐 곁들여요."],
    });
    expect(recipe.id).toMatch(/^custom-/);
    expect(push).toHaveBeenCalledWith("/recommend");
  });

  test("이름이 없거나 기본양념뿐이면 저장하지 않고 이유를 알려 준다", async () => {
    render(<RecipeFormScreen />);

    type("재료 1 이름", "소금");
    fireEvent.click(screen.getByRole("checkbox", { name: "재료 1 기본양념" }));
    await submit();

    expect(screen.getByText("메뉴 이름을 입력해 주세요.")).toBeInTheDocument();
    expect(
      screen.getByText("기본양념이 아닌 재료를 하나 이상 적어 주세요.")
    ).toBeInTheDocument();
    expect(repo.fake.accounts.size).toBe(0);
    expect(push).not.toHaveBeenCalled();
  });

  test("같은 재료를 두 번 적어도 한 번만 저장한다", async () => {
    render(<RecipeFormScreen />);

    type("메뉴 이름", "달걀 요리");
    type("재료 1 이름", "계란");
    fireEvent.click(screen.getByRole("button", { name: "재료 추가" }));
    type("재료 2 이름", " 계란 ");
    await submit();

    expect(savedState().customRecipes[0].ingredients).toEqual([{ name: "계란" }]);
  });

  test("저장하지 못하면 화면에 남아 다시 보낼 수 있다", async () => {
    render(<RecipeFormScreen />);

    type("메뉴 이름", "두부김치");
    type("재료 1 이름", "두부");
    repo.fake.failNext = 4;
    await submit();
    expect(push).not.toHaveBeenCalled();

    repo.fake.failNext = 0;
    await submit();
    expect(push).toHaveBeenCalledWith("/recommend");
    expect(savedState().customRecipes).toHaveLength(1);
  });
});

describe("추가한 메뉴의 추천과 기록", () => {
  async function addTofuKimchi() {
    render(<RecipeFormScreen />);
    type("메뉴 이름", "두부김치");
    type("재료 1 이름", "두부");
    fireEvent.click(screen.getByRole("button", { name: "재료 추가" }));
    type("재료 2 이름", "김치");
    await submit();
    return savedState().customRecipes[0];
  }

  test("재료가 재고에 있으면 내장 메뉴처럼 추천된다", async () => {
    const recipe = await addTofuKimchi();
    for (const name of ["두부", "김치"]) {
      await updateRefood((state) =>
        addIngredient(state, { name, expiresOn: "2026-12-25" }, "2026-12-17")
      );
    }
    document.body.innerHTML = "";

    render(<RecommendScreen />);

    const list = screen.getByRole("list", { name: "추천 메뉴" });
    const titles = within(list)
      .getAllByRole("article")
      .map((card) => within(card).getByRole("heading", { level: 3 }).textContent);
    expect(titles).toContain("두부김치");
    expect(recipe.id).toMatch(/^custom-/);
  });

  test("추천이 비어 있으면 직접 추가로 가는 길이 보인다", async () => {
    render(<RecommendScreen />);

    expect(
      await screen.findByRole("link", { name: "내 메뉴 직접 추가" })
    ).toHaveAttribute("href", "/recipes/new");
  });

  test("추가한 메뉴로도 식사를 기록할 수 있다", async () => {
    const recipe = await addTofuKimchi();
    document.body.innerHTML = "";

    render(<RecordScreen recipeId={recipe.id} />);

    expect(
      await screen.findByRole("heading", { name: "두부김치 기록" })
    ).toBeInTheDocument();
  });
});
