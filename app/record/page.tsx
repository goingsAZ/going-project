import type { Metadata } from "next";

import { RecordScreen } from "@/components/refood/record-screen";
import { RefoodGate } from "@/components/refood/refood-gate";

export const metadata: Metadata = { title: "식사 기록 · refood" };

export default async function NewRecordPage({ searchParams }: PageProps<"/record">) {
  const { date } = await searchParams;
  return (
    <RefoodGate>
      <RecordScreen initialDate={typeof date === "string" ? date : undefined} />
    </RefoodGate>
  );
}
