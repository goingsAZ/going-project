import { notFound } from "next/navigation";

import { RefoodGate } from "@/components/refood/refood-gate";
import { RecordScreen } from "@/components/refood/record-screen";
import { findRecipe } from "@/lib/refood/recipes";

export default async function RecordPage({
  params,
}: PageProps<"/record/[recipeId]">) {
  const { recipeId } = await params;
  if (!findRecipe(recipeId)) notFound();
  return (
    <RefoodGate>
      <RecordScreen recipeId={recipeId} />
    </RefoodGate>
  );
}
