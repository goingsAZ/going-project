import type { Metadata } from "next";

import { EditRecordScreen } from "@/components/refood/record-screen";
import { RefoodGate } from "@/components/refood/refood-gate";

export const metadata: Metadata = { title: "식사 기록 수정 · refood" };

export default async function EditRecordPage({
  params,
}: PageProps<"/record/edit/[mealId]">) {
  const { mealId } = await params;
  return (
    <RefoodGate>
      <EditRecordScreen mealId={mealId} />
    </RefoodGate>
  );
}
