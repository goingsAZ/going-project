import type { Metadata } from "next";

import { CalendarScreen } from "@/components/refood/calendar-screen";

export const metadata: Metadata = { title: "달력 · refood" };

export default async function CalendarPage({
  searchParams,
}: PageProps<"/calendar">) {
  const { date } = await searchParams;
  return <CalendarScreen initialDate={typeof date === "string" ? date : undefined} />;
}
