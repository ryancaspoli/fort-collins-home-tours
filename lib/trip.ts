export interface TripDay {
  date: string; // YYYY-MM-DD
  short: string; // "Fri"
  label: string; // "Fri, Jan 8"
}

export const TRIP_DAYS: TripDay[] = [
  { date: "2027-01-08", short: "Fri", label: "Fri, Jan 8" },
  { date: "2027-01-09", short: "Sat", label: "Sat, Jan 9" },
  { date: "2027-01-10", short: "Sun", label: "Sun, Jan 10" },
  { date: "2027-01-11", short: "Mon", label: "Mon, Jan 11" },
];

export const dayLabel = (date: string | null) =>
  TRIP_DAYS.find((d) => d.date === date)?.label ?? null;

/** "14:30" -> "2:30 PM" */
export function formatTime(t: string | null): string | null {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h)) return t;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m ?? 0).padStart(2, "0")} ${suffix}`;
}
