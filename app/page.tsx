import { RefoodGate } from "@/components/refood/refood-gate";
import { InventoryScreen } from "@/components/refood/inventory-screen";

export default function InventoryPage() {
  return (
    <RefoodGate>
      <InventoryScreen />
    </RefoodGate>
  );
}
