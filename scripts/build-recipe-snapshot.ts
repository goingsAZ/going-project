/**
 * Builds lib/refood/mfds-recipes.ts from a raw COOKRCP01 download.
 *
 *   bun scripts/fetch-recipe-db.ts <raw.json>
 *   bun scripts/build-recipe-snapshot.ts <raw.json>
 *
 * The result is committed; the app never calls the API at run time.
 */
import { readFile, writeFile } from "node:fs/promises";

import { buildCatalog, type RawRecipeRow } from "../lib/refood/catalog";
import { RECIPES } from "../lib/refood/recipes";

const OUTPUT = new URL("../lib/refood/mfds-recipes.ts", import.meta.url);

async function main() {
  const input = process.argv[2];
  if (!input) throw new Error("Usage: bun scripts/build-recipe-snapshot.ts <raw.json>");

  const rows = JSON.parse(await readFile(input, "utf8")) as RawRecipeRow[];
  const catalog = buildCatalog(
    rows,
    RECIPES.map((recipe) => recipe.name)
  );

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
