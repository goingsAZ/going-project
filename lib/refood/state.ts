import { daysBetween, type IsoDate } from "@/lib/refood/date";
import type { Recipe } from "@/lib/refood/recipes";

export type InventoryItem = {
  id: string;
  name: string;
  expiresOn: IsoDate;
  addedOn: IsoDate;
};

/** What happened to an ingredient that left the fridge. */
export type Disposal = {
  id: string;
  name: string;
  expiresOn: IsoDate;
  on: IsoDate;
  kind: "used" | "discarded";
};

export type ShoppingItem = { id: string; name: string; addedOn: IsoDate };

export const MEMBERS = ["인", "형", "희", "하"] as const;
export type Member = (typeof MEMBERS)[number];
export type Reaction = "liked" | "disliked" | "none";
export type Reactions = Record<Member, Reaction>;

export const MEAL_TYPES = ["아침", "점심", "저녁", "간식"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export type MealRecord = {
  id: string;
  date: IsoDate;
  /** Missing on records saved before meal types existed. */
  mealType?: MealType;
  /** Missing when the menu was typed in rather than picked from the recipes. */
  recipeId?: string;
  recipeName: string;
  comment: string;
  reactions: Reactions;
  usedUp: string[];
};

export type RefoodState = {
  version: 1;
  inventory: InventoryItem[];
  disposals: Disposal[];
  shopping: ShoppingItem[];
  meals: MealRecord[];
  /** Recipes the account added itself, recommended alongside the bundled ones. */
  customRecipes: Recipe[];
  /**
   * Recipes the account deleted. Bundled recipes live in the code, so their
   * deletion is remembered here; there is no way to restore them in the app.
   */
  deletedRecipeIds: string[];
};

export function emptyState(): RefoodState {
  return {
    version: 1,
    inventory: [],
    disposals: [],
    shopping: [],
    meals: [],
    customRecipes: [],
    deletedRecipeIds: [],
  };
}

const newId = () => crypto.randomUUID();

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function hasIngredient(state: RefoodState, name: string): boolean {
  const key = normalizeName(name);
  return state.inventory.some((item) => item.name === key);
}

export function addIngredient(
  state: RefoodState,
  input: { name: string; expiresOn: IsoDate },
  today: IsoDate
): RefoodState {
  const item: InventoryItem = {
    id: newId(),
    name: normalizeName(input.name),
    expiresOn: input.expiresOn,
    addedOn: today,
  };
  return { ...state, inventory: [...state.inventory, item] };
}

export type RecipeInput = {
  name: string;
  spicy: boolean;
  ingredients: { name: string; basic: boolean }[];
  steps: string[];
};

/**
 * Saves a recipe the user wrote. Names are tidied, blank and repeated
 * ingredients and blank steps are dropped.
 */
export function addRecipe(state: RefoodState, input: RecipeInput): RefoodState {
  const seen = new Set<string>();
  const ingredients: Recipe["ingredients"] = [];
  for (const ingredient of input.ingredients) {
    const name = normalizeName(ingredient.name);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    ingredients.push(ingredient.basic ? { name, basic: true } : { name });
  }
  const recipe: Recipe = {
    id: `custom-${newId()}`,
    name: normalizeName(input.name),
    ...(input.spicy ? { spicy: true as const } : {}),
    ingredients,
    steps: input.steps.map((step) => step.trim()).filter(Boolean),
  };
  return { ...state, customRecipes: [...state.customRecipes, recipe] };
}

/** Removes a recipe for good. Past meal records keep its name. */
export function deleteRecipe(state: RefoodState, id: string): RefoodState {
  return {
    ...state,
    customRecipes: state.customRecipes.filter((recipe) => recipe.id !== id),
    deletedRecipeIds: [...state.deletedRecipeIds, id],
  };
}

export function sortedInventory(state: RefoodState): InventoryItem[] {
  return [...state.inventory].sort(
    (a, b) =>
      a.expiresOn.localeCompare(b.expiresOn) || a.addedOn.localeCompare(b.addedOn)
  );
}

export type ExpiryStatus = "expired" | "soon" | "ok";

export const SOON_DAYS = 3;

export function expiryStatus(expiresOn: IsoDate, today: IsoDate): ExpiryStatus {
  const left = daysBetween(today, expiresOn);
  if (left < 0) return "expired";
  if (left <= SOON_DAYS) return "soon";
  return "ok";
}

function addToShopping(
  shopping: ShoppingItem[],
  name: string,
  today: IsoDate
): ShoppingItem[] {
  if (shopping.some((item) => item.name === name)) return shopping;
  return [...shopping, { id: newId(), name, addedOn: today }];
}

function removeFromInventory(
  state: RefoodState,
  item: InventoryItem,
  kind: Disposal["kind"],
  today: IsoDate
): RefoodState {
  return {
    ...state,
    inventory: state.inventory.filter((other) => other.id !== item.id),
    disposals: [
      ...state.disposals,
      { id: newId(), name: item.name, expiresOn: item.expiresOn, on: today, kind },
    ],
    shopping:
      kind === "used"
        ? addToShopping(state.shopping, item.name, today)
        : state.shopping,
  };
}

export function markUsedUp(
  state: RefoodState,
  itemId: string,
  today: IsoDate
): RefoodState {
  const item = state.inventory.find((other) => other.id === itemId);
  return item ? removeFromInventory(state, item, "used", today) : state;
}

export function discardIngredient(
  state: RefoodState,
  itemId: string,
  today: IsoDate
): RefoodState {
  const item = state.inventory.find((other) => other.id === itemId);
  return item ? removeFromInventory(state, item, "discarded", today) : state;
}

/**
 * Takes a wrongly registered ingredient out of the fridge. Unlike using it up
 * or discarding it, this leaves no record and adds nothing to the shopping list.
 */
export function deleteIngredient(state: RefoodState, itemId: string): RefoodState {
  return { ...state, inventory: state.inventory.filter((item) => item.id !== itemId) };
}

export function discardedCount(state: RefoodState): number {
  return state.disposals.filter((entry) => entry.kind === "discarded").length;
}

export type DisposalGroup = { name: string; records: Disposal[] };

/**
 * 버린 기록 or 다 쓴 기록 (`kind`) between `from` and `to` (both included; an
 * empty bound is open), grouped by ingredient name. The most frequent comes
 * first and each group's latest record comes first.
 */
export function disposalsBetween(
  state: RefoodState,
  kind: Disposal["kind"],
  from: IsoDate,
  to: IsoDate
): DisposalGroup[] {
  const groups = new Map<string, Disposal[]>();
  for (const entry of state.disposals) {
    if (entry.kind !== kind) continue;
    if ((from && entry.on < from) || (to && entry.on > to)) continue;
    groups.set(entry.name, [...(groups.get(entry.name) ?? []), entry]);
  }
  return [...groups]
    .map(([name, records]) => ({
      name,
      records: records.sort((a, b) => b.on.localeCompare(a.on)),
    }))
    .sort(
      (a, b) =>
        b.records.length - a.records.length || a.name.localeCompare(b.name, "ko")
    );
}

export function removeDisposal(state: RefoodState, id: string): RefoodState {
  return { ...state, disposals: state.disposals.filter((entry) => entry.id !== id) };
}

/** Adds a typed item. Unlike used-up ingredients, repeats are kept. */
export function addShoppingItem(
  state: RefoodState,
  name: string,
  today: IsoDate
): RefoodState {
  const item = { id: newId(), name: normalizeName(name), addedOn: today };
  return { ...state, shopping: [...state.shopping, item] };
}

export function removeShoppingItem(state: RefoodState, id: string): RefoodState {
  return { ...state, shopping: state.shopping.filter((item) => item.id !== id) };
}

export function noReactions(): Reactions {
  return { 인: "none", 형: "none", 희: "none", 하: "none" };
}

/**
 * Saves a meal. Each used-up ingredient leaves the fridge (the copy that
 * expires first) and goes on the shopping list.
 */
export function recordMeal(
  state: RefoodState,
  input: Omit<MealRecord, "id">,
  today: IsoDate
): RefoodState {
  let next: RefoodState = {
    ...state,
    meals: [...state.meals, { ...input, id: newId() }],
  };
  for (const name of input.usedUp) {
    const item = sortedInventory(next).find((other) => other.name === name);
    next = item
      ? removeFromInventory(next, item, "used", today)
      : { ...next, shopping: addToShopping(next.shopping, name, today) };
  }
  return next;
}

/**
 * Removes one meal record. The ingredients it marked as used up stay where the
 * record put them (docs/decisions/ingredient-usage.md).
 */
export function deleteMeal(state: RefoodState, id: string): RefoodState {
  return { ...state, meals: state.meals.filter((meal) => meal.id !== id) };
}

export function mealsOn(state: RefoodState, date: IsoDate): MealRecord[] {
  return state.meals.filter((meal) => meal.date === date);
}
