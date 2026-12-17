import { RefoodGate } from "@/components/refood/refood-gate";
import { RecordScreen } from "@/components/refood/record-screen";

// Recipes the account added are known only on the client, so an unknown id is
// reported by the screen instead of a 404.
export default async function RecordPage({
  params,
}: PageProps<"/record/[recipeId]">) {
  const { recipeId } = await params;
  return (
    <RefoodGate>
      <RecordScreen recipeId={recipeId} />
    </RefoodGate>
  );
}
