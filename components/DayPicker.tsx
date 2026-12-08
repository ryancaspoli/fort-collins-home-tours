"use client";

import { CalendarX } from "lucide-react";
import { TRIP_DAYS } from "@/lib/trip";

/** Four big buttons for Jan 8–11, plus "Not scheduled". */
export default function DayPicker({ value, onChange }: { value: string | null; onChange: (d: string | null) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {TRIP_DAYS.map((d) => {
        const on = value === d.date;
        return (
          <button
            key={d.date}
            onClick={() => onChange(on ? null : d.date)}
            className={`pressable flex h-16 flex-col items-center justify-center rounded-2xl ${on ? "bg-ios-blue text-white shadow-md" : "bg-gray-100 text-gray-800"}`}
          >
            <span className="text-[12px] font-semibold uppercase opacity-80">{d.short}</span>
            <span className="text-[20px] font-bold leading-none">{d.date.slice(-2).replace(/^0/, "")}</span>
          </button>
        );
      })}
      {value && (
        <button onClick={() => onChange(null)} className="col-span-4 flex h-11 items-center justify-center gap-2 text-[15px] text-ios-red">
          <CalendarX className="h-4 w-4" /> Take off the schedule
        </button>
      )}
    </div>
  );
}
