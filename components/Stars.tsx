"use client";

import { Star } from "lucide-react";
import { haptic } from "@/lib/ui";

export default function Stars({ value, onChange, size = "h-8 w-8", label }: { value: number | null; onChange?: (v: number) => void; size?: string; label: string }) {
  return (
    <div className="flex" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = value != null && n <= value;
        const icon = <Star className={`${size} ${on ? "fill-sunset text-sunset" : "text-gray-300"}`} strokeWidth={1.8} />;
        return onChange ? (
          <button
            key={n}
            onClick={() => {
              haptic();
              onChange(n);
            }}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            className="flex h-11 w-11 items-center justify-center"
          >
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </div>
  );
}
