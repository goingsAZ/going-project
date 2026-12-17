import { notFound } from "next/navigation";

import { RecordScreen } from "@/components/refood/record-screen";
import { findRecipe } from "@/lib/refood/recipes";

export default async function RecordPage({
  params,
}: PageProps<"/record/[recipeId]">) {
  const { recipeId } = await params;
  if (!findRecipe(recipeId)) notFound();
  return <RecordScreen recipeId={recipeId} />;
}
