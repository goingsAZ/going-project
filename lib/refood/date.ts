/** A calendar date in local time, formatted as `YYYY-MM-DD`. */
export type IsoDate = string;

export function toIsoDate(date: Date): IsoDate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayIso(): IsoDate {
  return toIsoDate(new Date());
}

export function fromIsoDate(iso: IsoDate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isIsoDate(value: string | null | undefined): value is IsoDate {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = fromIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  const ms = Date.UTC(...parts(to)) - Date.UTC(...parts(from));
  return Math.round(ms / 86_400_000);
}

function parts(iso: IsoDate): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m - 1, d];
}

export function formatMonthDay(iso: IsoDate): string {
  const [, m, d] = parts(iso);
  return `${m + 1}월 ${d}일`;
}
