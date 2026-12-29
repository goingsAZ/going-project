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

/**
 * A family member reactions are left for. `removed` members stay so past
 * reactions keep the name they had (docs/decisions/family-members.md).
 */
export type FamilyMember = { id: string; name: string; removed?: true };
export type Reaction = "liked" | "disliked" | "none";
/** Reaction per family member id. */
export type Reactions = Record<string, Reaction>;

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
  /** Missing until the account sets its family members; see `familyMembers`. */
  members?: FamilyMember[];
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

export const MAX_MEMBERS = 10;
export const MAX_MEMBER_NAME_LENGTH = 10;

/**
 * Before members could be set, reactions were keyed by four fixed members.
 * These keys only link those old reactions, in their original order, to the
 * members filled in for such accounts; they are never shown.
 */
const LEGACY_MEMBER_IDS = ["인", "형", "희", "하"];

/**
 * Every member the account has had, removed ones included, in the order they
 * were added. An account that never set members starts empty, or with
 * 가족1~가족4 when its meals still hold reactions of the old fixed members.
 */
export function familyMembers(state: RefoodState): FamilyMember[] {
  if (state.members) return state.members;
  const hasLegacyReactions = state.meals.some((meal) =>
    LEGACY_MEMBER_IDS.some((id) => id in meal.reactions)
  );
  if (!hasLegacyReactions) return [];
  return LEGACY_MEMBER_IDS.map((id, index) => ({ id, name: `가족${index + 1}` }));
}

/** Members who can react to new meals. */
export function currentMembers(state: RefoodState): FamilyMember[] {
  return familyMembers(state).filter((member) => !member.removed);
}

/** Why `name` cannot be saved (for member `exceptId` when renaming), or `null`. */
export function memberNameError(
  state: RefoodState,
  name: string,
  exceptId?: string
): string | null {
  const key = normalizeName(name);
  if (!key) return "이름을 입력해 주세요.";
  if (key.length > MAX_MEMBER_NAME_LENGTH) {
    return `이름은 ${MAX_MEMBER_NAME_LENGTH}자까지 쓸 수 있어요.`;
  }
  const members = currentMembers(state);
  if (members.some((member) => member.id !== exceptId && member.name === key)) {
    return "이미 있는 식구예요.";
  }
  if (exceptId === undefined && members.length >= MAX_MEMBERS) {
    return `식구는 ${MAX_MEMBERS}명까지 둘 수 있어요.`;
  }
  return null;
}

export function addMember(state: RefoodState, name: string): RefoodState {
  if (memberNameError(state, name)) return state;
  const member = { id: newId(), name: normalizeName(name) };
  return { ...state, members: [...familyMembers(state), member] };
}

export function renameMember(state: RefoodState, id: string, name: string): RefoodState {
  if (memberNameError(state, name, id)) return state;
  return {
    ...state,
    members: familyMembers(state).map((member) =>
      member.id === id ? { ...member, name: normalizeName(name) } : member
    ),
  };
}

/** Leaves the member out of new meals; past reactions keep showing its name. */
export function removeMember(state: RefoodState, id: string): RefoodState {
  return {
    ...state,
    members: familyMembers(state).map((member) =>
      member.id === id ? { ...member, removed: true as const } : member
    ),
  };
}

export function noReactions(members: FamilyMember[]): Reactions {
  return Object.fromEntries(members.map((member) => [member.id, "none" as const]));
}

/**
 * Each name leaves the fridge (the copy that expires first) and goes on the
 * shopping list.
 */
function consumeIngredients(state: RefoodState, names: string[], today: IsoDate): RefoodState {
  let next = state;
  for (const name of names) {
    const item = sortedInventory(next).find((other) => other.name === name);
    next = item
      ? removeFromInventory(next, item, "used", today)
      : { ...next, shopping: addToShopping(next.shopping, name, today) };
  }
  return next;
}

/** Saves a meal and uses up the ingredients it marks. */
export function recordMeal(
  state: RefoodState,
  input: Omit<MealRecord, "id">,
  today: IsoDate
): RefoodState {
  const meals = [...state.meals, { ...input, id: newId() }];
  return consumeIngredients({ ...state, meals }, input.usedUp, today);
}

/**
 * Overwrites a meal record. Only ingredients it did not already mark are used
 * up, and earlier marks are never taken back
 * (docs/decisions/ingredient-usage.md). A deleted record is not brought back.
 */
export function updateMeal(
  state: RefoodState,
  id: string,
  input: Omit<MealRecord, "id">,
  today: IsoDate
): RefoodState {
  const meal = state.meals.find((other) => other.id === id);
  if (!meal) return state;
  const added = input.usedUp.filter((name) => !meal.usedUp.includes(name));
  const updated: MealRecord = {
    ...input,
    id,
    reactions: { ...meal.reactions, ...input.reactions },
    usedUp: [...meal.usedUp, ...added],
  };
  const meals = state.meals.map((other) => (other === meal ? updated : other));
  return consumeIngredients({ ...state, meals }, added, today);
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

