"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import type { Criteria } from "@/lib/types";

const toNum = (s: string) => {
  const v = Number(s.replace(/[$,\s]/g, ""));
  return s.trim() === "" || Number.isNaN(v) ? null : v;
};

/** Edit the shared must-have list. Everyone in the room sees the same list. */
export default function CriteriaEditor() {
  const { criteria, setCriteria } = useRoom();
  const [draft, setDraft] = useState("");

  const save = (patch: Partial<Criteria>) => setCriteria({ ...criteria, ...patch });

  const row = "flex h-12 items-center border-b border-ios-separator px-4 last:border-0";
  const input = "ml-auto w-32 bg-transparent text-right font-semibold outline-none placeholder:font-normal placeholder:text-gray-400";

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <label className={row}>
          <span className="text-[15px]">Minimum beds</span>
          <input
            key={`b${criteria.minBeds}`}
            defaultValue={criteria.minBeds ?? ""}
            onBlur={(e) => save({ minBeds: toNum(e.target.value) })}
            inputMode="numeric"
            placeholder="Any"
            className={input}
          />
        </label>
        <label className={row}>
          <span className="text-[15px]">Max price</span>
          <input
            key={`p${criteria.maxPrice}`}
            defaultValue={criteria.maxPrice?.toLocaleString("en-US") ?? ""}
            onBlur={(e) => save({ maxPrice: toNum(e.target.value) })}
            inputMode="numeric"
            placeholder="No limit"
            className={input}
          />
        </label>
        <label className={row}>
          <span className="text-[15px]">Minimum sq ft</span>
          <input
            key={`s${criteria.minSqft}`}
            defaultValue={criteria.minSqft?.toLocaleString("en-US") ?? ""}
            onBlur={(e) => save({ minSqft: toNum(e.target.value) })}
            inputMode="numeric"
            placeholder="Any"
            className={input}
          />
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {criteria.features.map((f) => (
          <div key={f} className={row}>
            <span className="flex-1 text-[15px]">{f}</span>
            <button
              onClick={() => save({ features: criteria.features.filter((x) => x !== f) })}
              aria-label={`Remove ${f}`}
              className="-mr-3 flex h-11 w-11 items-center justify-center text-gray-400 active:text-ios-red"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = draft.trim();
            if (v && !criteria.features.includes(v)) save({ features: [...criteria.features, v] });
            setDraft("");
          }}
          className={row}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a must-have, e.g. Office" className="flex-1 bg-transparent outline-none" />
          <button disabled={!draft.trim()} aria-label="Add must-have" className="-mr-3 flex h-11 w-11 items-center justify-center text-brand disabled:text-gray-300">
            <Plus className="h-5 w-5" />
          </button>
        </form>
      </div>
      <p className="px-1 text-[13px] text-ios-gray">Beds, price and size are checked from each listing. Tap the others on each home to check them off.</p>
    </div>
  );
}
