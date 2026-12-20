/**
 * Builds lib/refood/mfds-recipes.ts from a raw COOKRCP01 download.
 *
 *   bun scripts/fetch-recipe-db.ts <raw.json>
 *   bun scripts/build-recipe-snapshot.ts <raw.json> [--allow-removal]
 *
 * Recorded meals point at recipe ids, so the build stops when a recipe of the
 * current snapshot would disappear. Pass --allow-removal once that is intended.
 *
 * The result is committed; the app never calls the API at run time.
 */
import { readFile, writeFile } from "node:fs/promises";

import { buildCatalog, removedIds, type RawRecipeRow } from "../lib/refood/catalog";
import { MFDS_RECIPES } from "../lib/refood/mfds-recipes";
import { RECIPES } from "../lib/refood/recipes";

const OUTPUT = new URL("../lib/refood/mfds-recipes.ts", import.meta.url);

async function main() {
  const input = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
  if (!input) throw new Error("Usage: bun scripts/build-recipe-snapshot.ts <raw.json>");

  const rows = JSON.parse(await readFile(input, "utf8")) as RawRecipeRow[];
  const catalog = buildCatalog(
    rows,
    RECIPES.map((recipe) => recipe.name)
  );

  const gone = removedIds(MFDS_RECIPES, catalog);
  if (gone.length > 0 && !process.argv.includes("--allow-removal")) {
    throw new Error(
      `${gone.length} recipes of the current snapshot would disappear (${gone
        .slice(0, 5)
        .join(", ")}...). Re-run with --allow-removal if that is intended.`
    );
  }

  const body = catalog.map((recipe) => `  ${JSON.stringify(recipe)},`).join("\n");
  await writeFile(
    OUTPUT,
    `import type { Recipe } from "@/lib/refood/recipes";

/**
 * 식품의약품안전처 식품안전나라 조리식품의 레시피 DB(COOKRCP01)에서 초보 기준으로
 * 거른 스냅샷. \`bun scripts/build-recipe-snapshot.ts\`로 만들며 직접 고치지 않는다.
 */
export const MFDS_RECIPES: Recipe[] = [
${body}
];
`,
    "utf8"
  );
  console.log(`${rows.length} rows -> ${catalog.length} recipes`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
