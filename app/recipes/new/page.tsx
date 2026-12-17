import type { Metadata } from "next";

import { RecipeFormScreen } from "@/components/refood/recipe-form-screen";
import { RefoodGate } from "@/components/refood/refood-gate";

export const metadata: Metadata = { title: "내 메뉴 추가 · refood" };

export default function NewRecipePage() {
  return (
    <RefoodGate>
      <RecipeFormScreen />
    </RefoodGate>
  );
}
