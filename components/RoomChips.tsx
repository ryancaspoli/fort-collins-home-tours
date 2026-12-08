"use client";

import type { RoomJump } from "@/lib/photos";

// A row of room buttons ("Living room", "Kitchen"...) that jump straight to that room's photos.
export default function RoomChips({
  rooms,
  active,
  onJump,
  tone = "dark",
  className = "",
}: {
  rooms: RoomJump[];
  active: string | null;
  onJump: (index: number) => void;
  tone?: "dark" | "light" | "glass";
  className?: string;
}) {
  if (rooms.length < 2) return null;
  return (
    <div className={`flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      {rooms.map((r) => {
        const on = r.label === active;
        const look =
          tone === "glass"
            ? on
              ? "bg-white text-gray-900"
              : "bg-white/15 text-white"
            : tone === "dark"
            ? on
              ? "bg-white text-gray-900"
              : "bg-black/40 text-white backdrop-blur-sm"
            : on
              ? "bg-brand text-white"
              : "bg-white text-gray-700 shadow-sm";
        return (
          <button
            key={r.label}
            onClick={(e) => {
              e.stopPropagation();
              onJump(r.index);
            }}
            className={`h-8 shrink-0 rounded-full px-3 text-[12px] font-semibold ${look}`}
          >
            {r.label}
          </button>
        );
      })}
    </div>
  );
}
