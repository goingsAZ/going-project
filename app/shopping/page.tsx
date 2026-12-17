import type { Metadata } from "next";

import { RefoodGate } from "@/components/refood/refood-gate";
import { ShoppingScreen } from "@/components/refood/shopping-screen";

export const metadata: Metadata = { title: "장보기 · refood" };

export default function ShoppingPage() {
  return (
    <RefoodGate>
      <ShoppingScreen />
    </RefoodGate>
  );
}
