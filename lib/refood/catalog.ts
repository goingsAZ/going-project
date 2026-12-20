import {
  BASIC_VOCABULARY,
  IGNORED,
  MAIN_VOCABULARY,
  SECTION_LABELS,
  SPICY_INGREDIENTS,
} from "@/lib/refood/catalog-vocabulary";
import type { Recipe, RecipeIngredient } from "@/lib/refood/recipes";

/** One row of the 식품안전나라 COOKRCP01 response. */
export type RawRecipeRow = Record<string, string>;

export const ALLOWED_CATEGORIES = ["반찬", "국&찌개", "일품", "밥"];
/** Ingredients that are not basic seasoning. */
export const MAX_MAIN_INGREDIENTS = 6;
export const MAX_STEPS = 6;

const MAX_DB_STEPS = 20;
/** A finished step ends like a sentence; the DB sometimes cuts the last one short. */
const FINISHED_STEP = /[.!다요)]$/;

const LOOKUP = new Map<string, RecipeIngredient>();
for (const [name, aliases] of Object.entries(BASIC_VOCABULARY)) {
  for (const alias of [name, ...aliases]) LOOKUP.set(alias, { name, basic: true });
}
for (const [name, aliases] of Object.entries(MAIN_VOCABULARY)) {
  for (const alias of [name, ...aliases]) LOOKUP.set(alias, { name });
}

const PREPARATION_PREFIX = /^(다진|채\s?썬|썬|삶은|불린|깐|으깬|볶은|데친|구운|마른|냉동|시판)\s*/;
const PREPARATION_SUFFIX = /\s*(다진\s?것|마른\s?것|채\s?썬\s?것)$/;

/** Looks a DB spelling up in the vocabulary, ignoring how it was prepared. */
function lookup(rawName: string): RecipeIngredient | "ignored" | undefined {
  let name = rawName.trim();
  for (;;) {
    if (IGNORED.has(name)) return "ignored";
    const found = LOOKUP.get(name) ?? LOOKUP.get(name.replace(/\s+/g, ""));
    if (found) return found;
    const stripped = name
      .replace(PREPARATION_PREFIX, "")
      .replace(PREPARATION_SUFFIX, "")
      .trim();
    if (stripped === name || stripped === "") return undefined;
    name = stripped;
  }
}

/** Splits on commas and line breaks that are not inside brackets. */
function splitOutsideBrackets(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(" || char === "[") depth++;
    if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
    if ((char === "," || char === "\n") && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

function removeBracketed(text: string): string {
  let result = text;
  for (;;) {
    const next = result.replace(/\([^()]*\)/g, "").replace(/\[[^[\]]*\]/g, "");
    if (next === result) return result;
    result = next;
  }
}

/**
 * Turns the free-text ingredient field into the app's ingredient list.
 * Returns null when any ingredient cannot be named with certainty.
 */
function parseIngredients(
  text: string,
  recipeName: string
): RecipeIngredient[] | null {
  const compactName = recipeName.replace(/\s+/g, "");
  const found = new Map<string, RecipeIngredient>();

  for (const rawLine of text.replace(/<br\s*\/?>/gi, "\n").split("\n")) {
    const line = removeBracketed(rawLine)
      .replace(/^[●·•\-\s]+/, "")
      .replace(/^재료\s+/, "")
      .replace(/^[^,:()]{1,15}:\s*/, "")
      .trim();
    if (!line) continue;
    const compactLine = line.replace(/\s+/g, "");
    if (compactLine === compactName || SECTION_LABELS.has(compactLine)) continue;

    for (const piece of splitOutsideBrackets(line)) {
      const name = removeBracketed(piece)
        .replace(/\s*(약간|조금|적당량|소량).*$/, "")
        .replace(/[\d⅓⅔½¼¾].*$/, "")
        .trim();
      if (!name) continue;
      const ingredient = lookup(name);
      if (ingredient === "ignored") continue;
      if (!ingredient) return null;
      if (!found.has(ingredient.name)) found.set(ingredient.name, ingredient);
    }
  }
  return [...found.values()];
}

function parseSteps(row: RawRecipeRow): string[] {
  const steps: string[] = [];
  for (let index = 1; index <= MAX_DB_STEPS; index++) {
    const text = row[`MANUAL${String(index).padStart(2, "0")}`];
    if (!text) continue;
    const step = text
      .replace(/\s*\n\s*/g, " ")
      .replace(/^\s*\d+\.\s*/, "")
      .replace(/(?<=[^A-Za-z0-9\s])[a-z]$/, "")
      .trim();
    if (step) steps.push(step);
  }
  return steps;
}

function tidyName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/**
 * Converts one DB row into a beginner-level recipe, or null when it falls
 * outside the beginner criteria or has an ingredient the app cannot name.
 */
export function convertRow(row: RawRecipeRow): Recipe | null {
  if (!ALLOWED_CATEGORIES.includes(row.RCP_PAT2 ?? "")) return null;
  const name = tidyName(row.RCP_NM ?? "");
  if (!name || !row.RCP_SEQ) return null;

  const steps = parseSteps(row);
  if (steps.length === 0 || steps.length > MAX_STEPS) return null;
  // The DB turns characters it cannot store (①, ×) into "?" and truncates some steps.
  if (steps.some((step) => step.includes("?"))) return null;
  if (!FINISHED_STEP.test(steps[steps.length - 1])) return null;

  const ingredients = parseIngredients(row.RCP_PARTS_DTLS ?? "", name);
  if (!ingredients) return null;
  const main = ingredients.filter((item) => !item.basic);
  if (main.length === 0 || main.length > MAX_MAIN_INGREDIENTS) return null;

  const spicy = ingredients.some((item) => SPICY_INGREDIENTS.has(item.name));
  return {
    id: `mfds-${row.RCP_SEQ}`,
    name,
    ...(spicy ? { spicy: true as const } : {}),
    source: "mfds",
    ingredients,
    steps,
  };
}

/**
 * The snapshot: every convertible row, ordered by DB sequence number. A name
 * the app already bundles, or an earlier DB row already used, is skipped.
 */
export function buildCatalog(
  rows: RawRecipeRow[],
  builtInNames: string[]
): Recipe[] {
  const taken = new Set(builtInNames.map(tidyName));
  const bySequence = [...rows].sort(
    (a, b) => Number(a.RCP_SEQ) - Number(b.RCP_SEQ)
  );
  const catalog: Recipe[] = [];
  for (const row of bySequence) {
    const recipe = convertRow(row);
    if (!recipe || taken.has(recipe.name)) continue;
    taken.add(recipe.name);
    catalog.push(recipe);
  }
  return catalog;
}

/**
 * Ids in the previous snapshot that the new one lacks. Meals already recorded
 * point at these ids, so a rebuild must not drop them unnoticed.
 */
export function removedIds(previous: Recipe[], next: Recipe[]): string[] {
  const kept = new Set(next.map((recipe) => recipe.id));
  return previous.filter((recipe) => !kept.has(recipe.id)).map((recipe) => recipe.id);
}
