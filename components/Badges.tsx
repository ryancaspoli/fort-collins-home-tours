import { Heart, Sparkles } from "lucide-react";
import type { Home, Person, Rating } from "@/lib/types";
import { matchOf, ratingInfo, statusInfo } from "@/lib/ui";
import { dayLabel, formatTime } from "@/lib/trip";
import { personInfo } from "@/lib/people";

export function RatingChip({ person, rating }: { person: Person; rating: Rating | null }) {
  const info = rating ? ratingInfo(rating) : null;
  return (
    <span
      className={`inline-flex h-7 items-center gap-1 rounded-full px-2 text-[12px] font-semibold ${info ? info.soft : "bg-gray-100 text-gray-400"}`}
    >
      <span className={`h-2 w-2 rounded-full ${personInfo(person).color}`} />
      {person[0]}
      <span>{info ? info.emoji : "–"}</span>
    </span>
  );
}

export function MatchBadge({ a, b }: { a: Rating | null; b: Rating | null }) {
  const m = matchOf(a, b);
  if (!m) return null;
  if (m === "must")
    return (
      <span className="inline-flex h-7 items-center gap-1 rounded-full bg-ios-green px-2.5 text-[12px] font-bold text-white">
        <Heart className="h-3.5 w-3.5 fill-white" /> Match
      </span>
    );
  if (m === "maybe")
    return (
      <span className="inline-flex h-7 items-center gap-1 rounded-full bg-amber-100 px-2.5 text-[12px] font-bold text-amber-800">
        <Sparkles className="h-3.5 w-3.5" /> Both maybe
      </span>
    );
  return (
    <span className="inline-flex h-7 items-center rounded-full bg-red-100 px-2.5 text-[12px] font-bold text-red-700">Both pass</span>
  );
}

export function StatusBadge({ home, showDay = true }: { home: Home; showDay?: boolean }) {
  const info = statusInfo(home.showing_status);
  const time = formatTime(home.showing_time);
  const day = dayLabel(home.tour_day);
  if (home.showing_status === "none" && !(showDay && day)) return null;
  let text = info.label;
  if (home.showing_status === "confirmed") text = [showDay ? day : null, time].filter(Boolean).join(" · ") || "Confirmed";
  else if (showDay && day && home.showing_status === "none") text = day;
  return (
    <span className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold ${info.soft}`}>
      <span className={`h-2 w-2 rounded-full ${info.dot}`} />
      {text}
    </span>
  );
}
