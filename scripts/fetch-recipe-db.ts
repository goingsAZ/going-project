/**
 * Downloads the whole 식품안전나라 조리식품의 레시피 DB (COOKRCP01) as raw JSON.
 *
 *   bun scripts/fetch-recipe-db.ts <output.json>
 *
 * Reads FOODSAFETY_API_KEY from the environment (bun loads .env.local). The key
 * never reaches the output file or the console.
 */
import { writeFile } from "node:fs/promises";

const PAGE_SIZE = 1000;
const SERVICE_URL = "http://openapi.foodsafetykorea.go.kr/api";

type Row = Record<string, string>;

async function fetchPage(key: string, start: number, end: number) {
  const response = await fetch(`${SERVICE_URL}/${key}/COOKRCP01/json/${start}/${end}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = (await response.json()) as {
    COOKRCP01?: { total_count?: string; row?: Row[]; RESULT?: { CODE?: string } };
  };
  const service = body.COOKRCP01;
  const code = service?.RESULT?.CODE;
  if (code !== "INFO-000") throw new Error(`API error ${code ?? "unknown"}`);
  return { total: Number(service?.total_count ?? 0), rows: service?.row ?? [] };
}

async function main() {
  const output = process.argv[2];
  const key = process.env.FOODSAFETY_API_KEY;
  if (!output) throw new Error("Usage: bun scripts/fetch-recipe-db.ts <output.json>");
  if (!key) throw new Error("FOODSAFETY_API_KEY is not set");

  const first = await fetchPage(key, 1, PAGE_SIZE);
  const rows = [...first.rows];
  for (let start = PAGE_SIZE + 1; start <= first.total; start += PAGE_SIZE) {
    rows.push(...(await fetchPage(key, start, start + PAGE_SIZE - 1)).rows);
  }
  if (rows.length !== first.total) {
    throw new Error(`Expected ${first.total} recipes, received ${rows.length}`);
  }
  await writeFile(output, JSON.stringify(rows), "utf8");
  console.log(`Saved ${rows.length} recipes to ${output}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
