import type { Metadata } from "next";

import { RefoodGate } from "@/components/refood/refood-gate";
import { RecommendScreen } from "@/components/refood/recommend-screen";

export const metadata: Metadata = { title: "추천 · refood" };

export default function RecommendPage() {
  return (
    <RefoodGate>
      <RecommendScreen />
    </RefoodGate>
  );
}
