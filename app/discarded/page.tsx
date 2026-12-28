import type { Metadata } from "next";

import { DiscardedScreen } from "@/components/refood/discarded-screen";
import { RefoodGate } from "@/components/refood/refood-gate";

export const metadata: Metadata = { title: "버린 재료 · refood" };

export default function DiscardedPage() {
  return (
    <RefoodGate>
      <DiscardedScreen />
    </RefoodGate>
  );
}
