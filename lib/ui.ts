import type { Rating, ShowingStatus } from "./types";

export const RATINGS: { value: Rating; label: string; emoji: string; on: string; soft: string }[] = [
  { value: "must", label: "Must-See", emoji: "😍", on: "bg-ios-green text-white", soft: "bg-green-100 text-green-800" },
  { value: "maybe", label: "Maybe", emoji: "🤔", on: "bg-ios-orange text-white", soft: "bg-amber-100 text-amber-800" },
  { value: "pass", label: "Pass", emoji: "👎", on: "bg-ios-red text-white", soft: "bg-red-100 text-red-700" },
];

export const ratingInfo = (r: Rating) => RATINGS.find((x) => x.value === r)!;

export const STATUSES: { value: ShowingStatus; label: string; soft: string; dot: string }[] = [
  { value: "none", label: "Not requested", soft: "bg-gray-100 text-gray-600", dot: "bg-gray-300" },
  { value: "requested", label: "Requested", soft: "bg-blue-100 text-blue-700", dot: "bg-ios-blue" },
  { value: "confirmed", label: "Confirmed", soft: "bg-green-100 text-green-800", dot: "bg-ios-green" },
  { value: "unavailable", label: "Unavailable", soft: "bg-red-100 text-red-700", dot: "bg-ios-red" },
];

export const statusInfo = (s: ShowingStatus) => STATUSES.find((x) => x.value === s) ?? STATUSES[0];

/** Both buyers picked the same rating. */
export function matchOf(a: Rating | null, b: Rating | null): Rating | null {
  return a && b && a === b ? a : null;
}

export function haptic() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(10);
}
