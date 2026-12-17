import type { Metadata } from "next";

import { RefoodGate } from "@/components/refood/refood-gate";
import { CalendarScreen } from "@/components/refood/calendar-screen";

export const metadata: Metadata = { title: "달력 · refood" };

export default async function CalendarPage({
  searchParams,
}: PageProps<"/calendar">) {
  const { date } = await searchParams;
  return (
    <RefoodGate>
      <CalendarScreen initialDate={typeof date === "string" ? date : undefined} />
    </RefoodGate>
  );
}
