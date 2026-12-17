import type { Metadata } from "next";

import { RecommendScreen } from "@/components/refood/recommend-screen";

export const metadata: Metadata = { title: "추천 · refood" };

export default function RecommendPage() {
  return <RecommendScreen />;
}
