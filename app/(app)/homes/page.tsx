"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownUp, ChevronRight, Columns3, Hand, Sparkles } from "lucide-react";
import { useSwipeDeck } from "@/lib/swipe-store";
import { useRoom } from "@/lib/room-store";
import { isBuyer } from "@/lib/people";
import type { Area, Home } from "@/lib/types";
import HomeCard from "@/components/HomeCard";
import LiveDot from "@/components/LiveDot";
import BrandBar from "@/components/BrandBar";

type Filter = "all" | "matches" | "todo" | "passed";
type Sort = "newest" | "price" | "beds";

const SORT_LABEL: Record<Sort, string> = { newest: "Newest", price: "Price", beds: "Beds" };

export default function HomesPage() {
  const { homes, person, ratingOf, loading, compareIds, setCompareIds, room, refresh } = useRoom();
  const deck = useSwipeDeck(room, person, refresh);
  const toSwipe = deck.candidates.filter((c) => !deck.swipes.some((s) => s.candidate_id === c.id && s.voter === person)).length;
  const buyer = isBuyer(person);
  const [filter, setFilter] = useState<Filter>("all");
  const [area, setArea] = useState<Area | "All">("All");
  const [sort, setSort] = useState<Sort>("newest");
  const [hintHidden, setHintHidden] = useState(false);

  const bothPassed = (h: Home) => ratingOf(h.id, "Ryan") === "pass" && ratingOf(h.id, "Madison") === "pass";

  const counts = useMemo(() => {
    const c = { all: 0, matches: 0, todo: 0, passed: 0 };
    for (const h of homes) {
      if (bothPassed(h)) c.passed++;
      else c.all++;
      if (ratingOf(h.id, "Ryan") === "must" && ratingOf(h.id, "Madison") === "must") c.matches++;
      if (buyer ? !ratingOf(h.id, person) : h.showing_status === "none" && !bothPassed(h)) c.todo++;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homes, ratingOf, person, buyer]);

  const list = useMemo(() => {
    const out = homes.filter((h) => {
      if (area !== "All" && h.area !== area) return false;
      switch (filter) {
        case "matches":
          return ratingOf(h.id, "Ryan") === "must" && ratingOf(h.id, "Madison") === "must";
        case "todo":
          return buyer ? !ratingOf(h.id, person) : h.showing_status === "none" && !bothPassed(h);
        case "passed":
          return bothPassed(h);
        default:
          return !bothPassed(h);
      }
    });
    out.sort((a, b) => {
      if (sort === "price") return (a.price ?? Infinity) - (b.price ?? Infinity);
      if (sort === "beds") return (b.beds ?? 0) - (a.beds ?? 0);
      return b.created_at.localeCompare(a.created_at);
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homes, filter, area, sort, ratingOf, person, buyer]);

  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "matches", label: "Matches" },
    { key: "todo", label: buyer ? "To Rate" : "To Book" },
    { key: "passed", label: "Passed" },
  ];

  return (
    <main className="px-4 pt-safe">
      <header className="pb-3 pt-4">
        <BrandBar />
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[34px] font-bold leading-tight tracking-tight">Homes</h1>
          <div className="flex items-center">
            <button
              onClick={() => setCompareIds(compareIds === null ? [] : null)}
              className={`flex h-11 items-center gap-1 rounded-full px-3 text-[15px] font-medium ${compareIds !== null ? "bg-brand text-white" : "text-brand active:bg-emerald-50"}`}
            >
              <Columns3 className="h-4 w-4" /> {compareIds !== null ? "Cancel" : "Compare"}
            </button>
            <button
              onClick={() => setSort(sort === "newest" ? "price" : sort === "price" ? "beds" : "newest")}
              className="flex h-11 items-center gap-1 rounded-full px-3 text-[15px] font-medium text-brand active:bg-emerald-50"
            >
              <ArrowDownUp className="h-4 w-4" /> {SORT_LABEL[sort]}
            </button>
          </div>
        </div>
        <p className="text-[13px] text-ios-gray">
          Fort Collins &amp; Windsor · 5+ beds <LiveDot />
        </p>
      </header>

      <div className="sticky top-0 z-30 -mx-4 bg-ios-bg/90 px-4 pb-3 pt-safe backdrop-blur-xl">
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-gray-200/80 p-1">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`h-9 rounded-lg text-[13px] font-semibold ${filter === f.key ? "bg-white shadow-sm" : "text-gray-600"}`}
            >
              {f.label}
              {counts[f.key] > 0 && <span className="ml-1 text-ios-gray">{counts[f.key]}</span>}
            </button>
          ))}
        </div>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {(["All", "Fort Collins", "Windsor", "Other"] as const).map((a) => (
            <button
              key={a}
              onClick={() => setArea(a)}
              className={`h-9 shrink-0 rounded-full px-4 text-[14px] font-medium ${
                area === a ? "bg-gray-900 text-white" : "bg-white text-gray-700 shadow-sm"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {deck.candidates.length > 0 && (
        <Link href="/swipe" className="pressable mb-3 flex items-center gap-3 rounded-2xl bg-brand p-3 pl-4 text-white shadow-sm">
          <Sparkles className="h-6 w-6 shrink-0 text-sunset" />
          <span className="flex-1">
            <span className="block text-[16px] font-semibold">{isBuyer(person) ? (toSwipe ? `${toSwipe} new homes to swipe` : "All caught up on new homes") : "Homes like your favorites"}</span>
            <span className="block text-[13px] text-white/80">Picked to match what you two love</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0" />
        </Link>
      )}

      {!hintHidden && homes.length > 0 && (
        <button
          onClick={() => setHintHidden(true)}
          className="mb-3 flex w-full items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-left text-[13px] text-emerald-900"
        >
          <Hand className="h-4 w-4 shrink-0" />
          {buyer ? "Swipe a home left to rate it fast. Tap to see details." : "Swipe a home left to mark it requested or unavailable."}
        </button>
      )}

      <div className={`space-y-3 ${compareIds !== null ? "pb-24" : ""}`}>
        {list.map((h) => (
          <HomeCard key={h.id} home={h} />
        ))}
      </div>

      {!loading && list.length === 0 && (
        <div className="mt-16 px-6 text-center">
          <p className="text-5xl">🏡</p>
          <p className="mt-3 text-[17px] font-semibold">{homes.length === 0 ? "No homes yet" : "Nothing here"}</p>
          <p className="mt-1 text-[15px] text-ios-gray">
            {homes.length === 0 ? "Tap the orange + below and paste a Zillow, Redfin or Realtor.com link." : "Try a different filter."}
          </p>
        </div>
      )}
      {compareIds !== null && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+64px)] z-40 mx-auto max-w-lg px-4 pb-3">
          <div className="flex items-center gap-3 rounded-2xl bg-gray-900 p-3 pl-4 text-white shadow-xl">
            <span className="flex-1 text-[15px]">{compareIds.length === 0 ? "Tap up to 3 homes" : `${compareIds.length} of 3 picked`}</span>
            <Link
              href="/compare"
              aria-disabled={compareIds.length < 2}
              className={`flex h-11 items-center rounded-xl px-4 text-[15px] font-semibold ${compareIds.length < 2 ? "pointer-events-none bg-white/20 text-white/60" : "bg-sunset text-white"}`}
            >
              Compare
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
