"use client";

import type { Rating } from "@/lib/types";
import { RATINGS, haptic } from "@/lib/ui";

/** Big three-button picker. Tap the current choice again to clear it. */
export default function RatingPicker({ value, onChange }: { value: Rating | null; onChange: (r: Rating | null) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {RATINGS.map((r) => {
        const on = value === r.value;
        return (
          <button
            key={r.value}
            onClick={() => {
              haptic();
              onChange(on ? null : r.value);
            }}
            className={`pressable flex h-20 flex-col items-center justify-center gap-1 rounded-2xl text-[14px] font-semibold ${
              on ? `${r.on} shadow-md` : "bg-gray-100 text-gray-700"
            }`}
          >
            <span className="text-2xl">{r.emoji}</span>
            {r.label}
          </button>
        );
      })}
    </div>
  );
}
