import type { Metadata } from "next";

import { DiscardedScreen } from "@/components/refood/discarded-screen";
import { RefoodGate } from "@/components/refood/refood-gate";

export const metadata: Metadata = { title: "다 쓴 재료와 버린 재료 · refood" };

export default async function DiscardedPage({
  searchParams,
}: PageProps<"/discarded">) {
  const { tab } = await searchParams;
  return (
    <RefoodGate>
      <DiscardedScreen initialTab={tab === "used" ? "used" : "discarded"} />
    </RefoodGate>
  );
}
