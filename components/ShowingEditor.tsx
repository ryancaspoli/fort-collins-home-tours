"use client";

import { Clock } from "lucide-react";
import type { Home, ShowingStatus } from "@/lib/types";
import { useRoom } from "@/lib/room-store";
import { STATUSES, statusInfo } from "@/lib/ui";
import { dayLabel, formatTime } from "@/lib/trip";

export default function ShowingEditor({ home }: { home: Home }) {
  const { person, updateHome } = useRoom();
  const canEdit = person === "Realtor";
  const info = statusInfo(home.showing_status);

  if (!canEdit) {
    return (
      <div className="flex items-center gap-3">
        <span className={`h-3 w-3 rounded-full ${info.dot}`} />
        <div>
          <p className="text-[17px] font-semibold">{info.label}</p>
          {home.showing_status === "confirmed" && (
            <p className="text-[15px] text-gray-600">
              {[dayLabel(home.tour_day), formatTime(home.showing_time)].filter(Boolean).join(" at ") || "Time to be set"}
            </p>
          )}
          <p className="mt-0.5 text-[13px] text-ios-gray">Your realtor updates this.</p>
        </div>
      </div>
    );
  }

  const set = (s: ShowingStatus) => updateHome(home.id, { showing_status: s });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {STATUSES.map((s) => (
          <button
            key={s.value}
            onClick={() => set(s.value)}
            className={`pressable flex h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold ${
              home.showing_status === s.value ? `${s.soft} ring-2 ring-current` : "bg-gray-100 text-gray-700"
            }`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
            {s.label}
          </button>
        ))}
      </div>
      {home.showing_status === "confirmed" && (
        <label className="flex h-12 items-center gap-3 rounded-xl bg-gray-100 px-4">
          <Clock className="h-5 w-5 text-ios-gray" />
          <span className="text-[15px] text-gray-600">Showing time</span>
          <input
            type="time"
            value={home.showing_time ?? ""}
            onChange={(e) => updateHome(home.id, { showing_time: e.target.value || null })}
            className="ml-auto bg-transparent text-right font-semibold outline-none"
          />
        </label>
      )}
    </div>
  );
}
