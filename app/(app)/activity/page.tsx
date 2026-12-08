"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import { personInfo } from "@/lib/people";
import { SEEN_KEY } from "@/components/BrandBar";

function when(iso: string) {
  const d = new Date(iso);
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function ActivityPage() {
  const router = useRouter();
  const { activity, homes } = useRoom();

  // Opening the feed marks everything as read on this phone.
  useEffect(() => {
    if (activity[0]) localStorage.setItem(SEEN_KEY, activity[0].created_at);
  }, [activity]);

  return (
    <main className="px-4 pt-safe">
      <button onClick={() => router.back()} className="-ml-2 flex h-11 items-center pt-2 text-[17px] text-brand">
        <ChevronLeft className="h-7 w-7" /> Back
      </button>
      <h1 className="pb-4 text-[34px] font-bold leading-tight tracking-tight">Activity</h1>

      {activity.length === 0 && <p className="mt-10 text-center text-[15px] text-ios-gray">Ratings, notes, and showing updates from everyone show up here.</p>}

      <ol className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {activity.map((a) => {
          const home = a.home_id ? homes.find((h) => h.id === a.home_id) : null;
          const body = (
            <>
              <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[14px] font-bold text-white ${personInfo(a.actor).color}`}>
                {a.actor[0]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug">
                  <span className="font-semibold">{a.actor}</span> {a.message}
                </span>
                <span className="text-[12px] text-ios-gray">{when(a.created_at)}</span>
              </span>
            </>
          );
          return (
            <li key={a.id} className="border-b border-ios-separator last:border-0">
              {home ? (
                <Link href={`/home/${home.id}`} className="flex gap-3 px-4 py-3 active:bg-gray-50">
                  {body}
                </Link>
              ) : (
                <div className="flex gap-3 px-4 py-3">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
