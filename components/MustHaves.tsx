"use client";

import { Check, HelpCircle, X } from "lucide-react";
import type { Home } from "@/lib/types";
import { useRoom } from "@/lib/room-store";
import { scoreHome } from "@/lib/criteria";

/** Must-have checklist for one home. Auto rows come from the listing; tap the others to check them off. */
export default function MustHaves({ home }: { home: Home }) {
  const { criteria, updateHome } = useRoom();
  const { checks, met, total } = scoreHome(home, criteria);

  function toggle(label: string) {
    const has = home.features.includes(label);
    updateHome(home.id, { features: has ? home.features.filter((f) => f !== label) : [...home.features, label] }, true);
  }

  if (total === 0) return <p className="text-[15px] text-ios-gray">Add must-haves on the Me tab.</p>;

  return (
    <div>
      <p className="mb-3 text-[15px] font-semibold">
        {met} of {total} must-haves
      </p>
      <div className="space-y-2">
        {checks.map((c) => {
          const icon =
            c.met === true ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>
            ) : c.met === false ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-gray-500"><X className="h-4 w-4" strokeWidth={3} /></span>
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-gray-400"><HelpCircle className="h-4 w-4" /></span>
            );
          return c.auto ? (
            <div key={c.label} className="flex h-11 items-center gap-3 px-1">
              {icon}
              <span className="flex-1 text-[15px]">{c.label}</span>
              <span className="text-[12px] text-ios-gray">{c.met === null ? "Details missing" : "From listing"}</span>
            </div>
          ) : (
            <button key={c.label} onClick={() => toggle(c.label)} className="pressable flex h-11 w-full items-center gap-3 rounded-xl px-1 text-left active:bg-gray-50">
              {icon}
              <span className="flex-1 text-[15px]">{c.label}</span>
              <span className="text-[12px] text-ios-gray">Tap to {c.met ? "uncheck" : "check"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
