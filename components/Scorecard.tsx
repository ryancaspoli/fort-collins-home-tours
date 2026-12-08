"use client";

import type { Home, ScoreKey } from "@/lib/types";
import { useRoom } from "@/lib/room-store";
import { BUYERS, isBuyer, personInfo } from "@/lib/people";
import Stars from "./Stars";

export const SCORE_KEYS: { key: ScoreKey; label: string }[] = [
  { key: "kitchen", label: "Kitchen" },
  { key: "yard", label: "Yard" },
  { key: "garage", label: "Garage" },
  { key: "layout", label: "Layout" },
];

/** Average of the filled-in stars, or null */
export function scoreAverage(s: { kitchen: number | null; yard: number | null; garage: number | null; layout: number | null } | null) {
  if (!s) return null;
  const vals = SCORE_KEYS.map((k) => s[k.key]).filter((v): v is number => v != null);
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}

/** 30-second after-showing scorecard. Buyers tap stars; everyone sees both averages. */
export default function Scorecard({ home }: { home: Home }) {
  const { person, scorecardOf, setScore } = useRoom();
  const mine = isBuyer(person) ? scorecardOf(home.id, person) : null;

  return (
    <div className="space-y-1">
      {isBuyer(person) &&
        SCORE_KEYS.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between">
            <span className="text-[15px] text-gray-700">{label}</span>
            <Stars label={`${label} rating`} value={mine?.[key] ?? null} onChange={(v) => setScore(home.id, key, v)} />
          </div>
        ))}
      <div className={`flex gap-4 ${isBuyer(person) ? "mt-2 border-t border-ios-separator pt-3" : ""}`}>
        {BUYERS.map((b) => {
          const avg = scoreAverage(scorecardOf(home.id, b));
          return (
            <div key={b} className="flex items-center gap-2 text-[14px]">
              <span className={`h-2.5 w-2.5 rounded-full ${personInfo(b).color}`} />
              <span className="text-gray-600">{b}</span>
              <span className="font-semibold">{avg != null ? `${avg} ★` : "–"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
