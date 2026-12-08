"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { useRoom } from "@/lib/room-store";

export const SEEN_KEY = "fc-activity-seen";

/** Logo + family name above each tab's big title, with the activity bell on the right. */
export default function BrandBar() {
  const { activity, person } = useRoom();
  const [seen, setSeen] = useState<string>("");
  useEffect(() => setSeen(localStorage.getItem(SEEN_KEY) ?? ""), [activity.length]);
  const unread = activity.filter((a) => a.created_at > seen && a.actor !== person).length;

  return (
    <div className="flex items-center justify-between gap-2">
      <p className="flex min-w-0 items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="h-6 w-6 shrink-0 rounded-[7px]" />
        <span className="truncate">{BRAND.name}</span>
      </p>
      <Link href="/activity" aria-label={unread ? `Activity, ${unread} new` : "Activity"} className="relative -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand active:bg-emerald-50">
        <Bell className="h-6 w-6" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-sunset px-1 text-[11px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    </div>
  );
}
