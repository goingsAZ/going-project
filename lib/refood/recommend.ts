import type { IsoDate } from "@/lib/refood/date";
import type { Recipe } from "@/lib/refood/recipes";
import type { MealRecord, RefoodState } from "@/lib/refood/state";

export type Recommendation = {
  recipe: Recipe;
  /** Earliest expiry among the stocked ingredients this recipe uses. */
  earliestExpiry: IsoDate;
  lastMeal: MealRecord | undefined;
  /** How many stocked ingredients this recipe uses (basic seasoning not counted). */
  stockedCount: number;
};

/**
 * Recipes whose every non-basic ingredient is in stock, the one using the
 * soonest-expiring ingredient first. Among recipes with the same soonest
 * expiry, the one using more stocked ingredients comes first, then recipes
 * not taken from the 식품안전나라 snapshot, then by name.
 */
export function recommend(
  state: RefoodState,
  recipes: Recipe[]
): Recommendation[] {
  const earliestByName = new Map<string, IsoDate>();
  for (const item of state.inventory) {
    const current = earliestByName.get(item.name);
    if (!current || item.expiresOn < current) {
      earliestByName.set(item.name, item.expiresOn);
    }
  }

  const result: Recommendation[] = [];
  for (const recipe of recipes) {
    const needed = recipe.ingredients.filter((item) => !item.basic);
    // A recipe with nothing to check against the fridge has no expiry to rank by.
    if (needed.length === 0) continue;
    const expiries = needed.map((item) => earliestByName.get(item.name));
    if (expiries.some((expiry) => expiry === undefined)) continue;
    result.push({
      recipe,
      earliestExpiry: (expiries as IsoDate[]).sort()[0],
      lastMeal: lastMealOf(state, recipe.id),
      stockedCount: needed.length,
    });
  }

  return result.sort(
    (a, b) =>
      a.earliestExpiry.localeCompare(b.earliestExpiry) ||
      b.stockedCount - a.stockedCount ||
      Number(a.recipe.source === "mfds") - Number(b.recipe.source === "mfds") ||
      a.recipe.name.localeCompare(b.recipe.name, "ko")
  );
}

function lastMealOf(state: RefoodState, recipeId: string) {
  return state.meals
    .filter((meal) => meal.recipeId === recipeId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}
