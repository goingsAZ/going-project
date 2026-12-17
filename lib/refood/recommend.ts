import type { IsoDate } from "@/lib/refood/date";
import type { Recipe } from "@/lib/refood/recipes";
import type { MealRecord, RefoodState } from "@/lib/refood/state";

export type Recommendation = {
  recipe: Recipe;
  /** Earliest expiry among the stocked ingredients this recipe uses. */
  earliestExpiry: IsoDate;
  lastMeal: MealRecord | undefined;
};

/**
 * Recipes whose every non-basic ingredient is in stock, the one using the
 * soonest-expiring ingredient first.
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
    });
  }

  return result.sort((a, b) => a.earliestExpiry.localeCompare(b.earliestExpiry));
}

function lastMealOf(state: RefoodState, recipeId: string) {
  return state.meals
    .filter((meal) => meal.recipeId === recipeId)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}
