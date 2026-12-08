"use client";

import { useRouter } from "next/navigation";
import { Ban, Check, Clock, House, ThumbsDown, ThumbsUp, HelpCircle } from "lucide-react";
import type { Home } from "@/lib/types";
import { useRoom } from "@/lib/room-store";
import { isBuyer } from "@/lib/people";
import { formatPrice, statsLine, street } from "@/lib/format";
import { haptic } from "@/lib/ui";
import { scoreHome } from "@/lib/criteria";
import { MatchBadge, RatingChip, StatusBadge } from "./Badges";
import SwipeRow, { type SwipeAction } from "./SwipeRow";

export function HomeThumb({ home, className = "h-24 w-24" }: { home: Home; className?: string }) {
  return home.photo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={home.photo_url} alt="" loading="lazy" className={`${className} shrink-0 rounded-xl bg-gray-100 object-cover`} />
  ) : (
    <div className={`${className} flex shrink-0 items-center justify-center rounded-xl bg-gray-100`}>
      <House className="h-8 w-8 text-gray-300" />
    </div>
  );
}

export default function HomeCard({ home }: { home: Home }) {
  const router = useRouter();
  const { person, ratingOf, setRating, updateHome, criteria, compareIds, toggleCompare } = useRoom();
  const must = scoreHome(home, criteria);
  const selecting = compareIds !== null;
  const selected = compareIds?.includes(home.id) ?? false;
  const r = ratingOf(home.id, "Ryan");
  const m = ratingOf(home.id, "Madison");

  const actions: SwipeAction[] = isBuyer(person)
    ? [
        { label: "Must-See", icon: <ThumbsUp className="h-5 w-5" />, className: "bg-ios-green", onClick: () => (haptic(), setRating(home.id, "must")) },
        { label: "Maybe", icon: <HelpCircle className="h-5 w-5" />, className: "bg-ios-orange", onClick: () => (haptic(), setRating(home.id, "maybe")) },
        { label: "Pass", icon: <ThumbsDown className="h-5 w-5" />, className: "bg-ios-red", onClick: () => (haptic(), setRating(home.id, "pass")) },
      ]
    : [
        { label: "Requested", icon: <Clock className="h-5 w-5" />, className: "bg-brand", onClick: () => updateHome(home.id, { showing_status: "requested" }) },
        { label: "Unavailable", icon: <Ban className="h-5 w-5" />, className: "bg-ios-red", onClick: () => updateHome(home.id, { showing_status: "unavailable" }) },
      ];

  return (
    <SwipeRow actions={selecting ? [] : actions} onTap={() => (selecting ? toggleCompare(home.id) : router.push(`/home/${home.id}`))}>
      <div className={`flex gap-3 p-3 ${selected ? "bg-emerald-50" : ""}`}>
        {selecting && (
          <span className={`mt-9 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${selected ? "border-brand bg-brand text-white" : "border-gray-300"}`}>
            {selected && <Check className="h-4 w-4" strokeWidth={3} />}
          </span>
        )}
        <HomeThumb home={home} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[19px] font-bold tracking-tight">{formatPrice(home.price)}</span>
            <span className="shrink-0 text-[12px] font-medium text-ios-gray">{home.area}</span>
          </div>
          <p className="truncate text-[15px] font-medium">{street(home.address)}</p>
          <p className="truncate text-[13px] text-ios-gray">
            {statsLine(home)}
            {home.neighborhood ? ` · ${home.neighborhood}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <RatingChip person="Ryan" rating={r} />
            <RatingChip person="Madison" rating={m} />
            <MatchBadge a={r} b={m} />
            <StatusBadge home={home} />
            {must.total > 0 && (
              <span className={`inline-flex h-7 items-center rounded-full px-2.5 text-[12px] font-semibold ${must.met === must.total ? "bg-brand text-white" : "bg-gray-100 text-gray-600"}`}>
                ✓ {must.met}/{must.total}
              </span>
            )}
          </div>
        </div>
      </div>
    </SwipeRow>
  );
}
