"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronLeft, Clock, ExternalLink, MapPinned, Navigation, OctagonX, PartyPopper, RotateCcw, ThumbsUp } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import type { Home } from "@/lib/types";
import { TRIP_DAYS, formatTime } from "@/lib/trip";
import { orderDay } from "@/lib/order";
import { formatFullPrice, statsLine, street } from "@/lib/format";
import { appleMapsUrl, googleMapsUrl } from "@/lib/maps";
import { scoreHome } from "@/lib/criteria";
import { isBuyer } from "@/lib/people";
import { HomeThumb } from "@/components/HomeCard";
import { MatchBadge, RatingChip } from "@/components/Badges";
import Sheet from "@/components/Sheet";
import RatingPicker from "@/components/RatingPicker";
import Scorecard from "@/components/Scorecard";
import PhotoStrip from "@/components/PhotoStrip";
import NotesSection from "@/components/NotesSection";

/** Today's trip day if we're on the trip, else the first day that has homes. */
function defaultDay(homes: Home[]) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (TRIP_DAYS.some((d) => d.date === today)) return today;
  return TRIP_DAYS.find((d) => homes.some((h) => h.tour_day === d.date))?.date ?? TRIP_DAYS[0].date;
}

export default function TourPage() {
  const router = useRouter();
  const { homes, person, ratingOf, setRating, updateHome, criteria, notesFor, loading } = useRoom();
  const [day, setDay] = useState<string | null>(null);
  const [wrapUp, setWrapUp] = useState<Home | null>(null);

  useEffect(() => {
    if (loading || day) return;
    setDay(new URLSearchParams(window.location.search).get("day") ?? defaultDay(homes));
  }, [loading, homes, day]);

  const stops = useMemo(
    () => (day ? orderDay(homes.filter((h) => h.tour_day === day && h.showing_status !== "unavailable")) : []),
    [homes, day],
  );
  const current = stops.find((h) => !h.visited_at) ?? null;
  const done = stops.filter((h) => h.visited_at).length;
  const label = TRIP_DAYS.find((d) => d.date === day)?.label ?? "";

  function finish(h: Home) {
    updateHome(h.id, { visited_at: new Date().toISOString() });
    setWrapUp(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const bigBtn = "pressable flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold";

  return (
    <main className="px-4 pt-safe pb-6">
      <div className="flex items-center justify-between pt-2">
        <button onClick={() => router.push("/trip")} className="-ml-2 flex h-11 items-center text-[17px] text-brand">
          <ChevronLeft className="h-7 w-7" /> Trip
        </button>
        <span className="text-[13px] font-semibold uppercase tracking-wide text-sunset">Tour mode</span>
      </div>

      <div className="no-scrollbar -mx-4 mt-1 flex gap-2 overflow-x-auto px-4 py-1">
        {TRIP_DAYS.map((d) => (
          <button
            key={d.date}
            onClick={() => setDay(d.date)}
            className={`h-9 shrink-0 rounded-full px-4 text-[14px] font-medium ${day === d.date ? "bg-brand text-white" : "bg-white text-gray-700 shadow-sm"}`}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <h1 className="text-[28px] font-bold tracking-tight">{label}</h1>
        {stops.length > 0 && (
          <span className="text-[15px] font-semibold text-gray-600">
            {Math.min(done + 1, stops.length)} of {stops.length}
          </span>
        )}
      </div>
      {stops.length > 0 && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200">
          <div className="h-full rounded-full bg-sunset transition-all" style={{ width: `${(done / stops.length) * 100}%` }} />
        </div>
      )}

      {stops.length === 0 && !loading && (
        <p className="mt-16 text-center text-[15px] text-ios-gray">No homes on this day yet. Add some from the Trip tab.</p>
      )}

      {current && (
        <article className="mt-4 overflow-hidden rounded-3xl bg-white shadow-sm">
          <HomeThumb home={current} className="h-48 w-full rounded-none" />
          <div className="p-4">
            <p className="text-[13px] font-semibold uppercase tracking-wide text-sunset">{done === 0 ? "First stop" : "Next up"}</p>
            <h2 className="mt-1 text-[24px] font-bold leading-tight">{street(current.address)}</h2>
            <p className="text-[15px] text-ios-gray">{current.address.split(",").slice(1).join(",").trim()}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[15px]">
              {current.showing_status === "confirmed" && current.showing_time && (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 font-semibold text-green-800">
                  <Clock className="h-4 w-4" /> {formatTime(current.showing_time)}
                </span>
              )}
              <span className="font-semibold">{formatFullPrice(current.price)}</span>
              <span className="text-gray-600">{statsLine(current)}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <RatingChip person="Ryan" rating={ratingOf(current.id, "Ryan")} />
              <RatingChip person="Madison" rating={ratingOf(current.id, "Madison")} />
              <MatchBadge a={ratingOf(current.id, "Ryan")} b={ratingOf(current.id, "Madison")} />
              {(() => {
                const m = scoreHome(current, criteria);
                return m.total ? <span className="inline-flex h-7 items-center rounded-full bg-gray-100 px-2.5 text-[12px] font-semibold text-gray-600">✓ {m.met}/{m.total} must-haves</span> : null;
              })()}
            </div>

            {(() => {
              const flagged = notesFor(current.id).filter((n) => n.kind !== "note");
              return flagged.length ? (
                <ul className="mt-3 space-y-1.5">
                  {flagged.map((n) => (
                    <li key={n.id} className="flex items-start gap-2 text-[14px]">
                      {n.kind === "highlight" ? <ThumbsUp className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> : <OctagonX className="mt-0.5 h-4 w-4 shrink-0 text-ios-red" />}
                      <span>
                        {n.body} <span className="text-ios-gray">· {n.author}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null;
            })()}

            <div className="mt-4 flex gap-2">
              <a href={appleMapsUrl(current.address)} target="_blank" rel="noreferrer" className={`${bigBtn} bg-brand text-white`}>
                <Navigation className="h-5 w-5" /> Apple Maps
              </a>
              <a href={googleMapsUrl(current.address)} target="_blank" rel="noreferrer" className={`${bigBtn} bg-emerald-50 text-brand`}>
                <MapPinned className="h-5 w-5" /> Google
              </a>
            </div>
            <button onClick={() => setWrapUp(current)} className={`${bigBtn} mt-2 w-full bg-sunset text-white`}>
              <CheckCircle2 className="h-5 w-5" /> Done here, rate it
            </button>
            {current.url && (
              <a href={current.url} target="_blank" rel="noreferrer" className="mt-1 flex h-11 items-center justify-center gap-1.5 text-[15px] text-brand">
                <ExternalLink className="h-4 w-4" /> Open listing
              </a>
            )}
          </div>
        </article>
      )}

      {!current && stops.length > 0 && (
        <div className="mt-6 rounded-3xl bg-white p-6 text-center shadow-sm">
          <PartyPopper className="mx-auto h-10 w-10 text-sunset" />
          <p className="mt-2 text-[20px] font-bold">Day complete!</p>
          <p className="mt-1 text-[15px] text-ios-gray">
            {stops.filter((h) => ratingOf(h.id, "Ryan") === "must" && ratingOf(h.id, "Madison") === "must").length} of {stops.length} homes are a Match.
          </p>
          <Link href="/compare" className="pressable mt-4 inline-flex h-12 items-center rounded-2xl bg-brand px-5 font-semibold text-white">
            Compare today&apos;s homes
          </Link>
        </div>
      )}

      {stops.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">All stops</h2>
          <ol className="overflow-hidden rounded-2xl bg-white shadow-sm">
            {stops.map((h, i) => {
              const isCurrent = h.id === current?.id;
              return (
                <li key={h.id} className="flex items-center gap-3 border-b border-ios-separator px-3 py-2 last:border-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                      h.visited_at ? "bg-brand text-white" : isCurrent ? "bg-sunset text-white" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {h.visited_at ? "✓" : i + 1}
                  </span>
                  <Link href={`/home/${h.id}`} className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{street(h.address)}</span>
                    <span className="block text-[12px] text-ios-gray">
                      {h.showing_status === "confirmed" && h.showing_time ? formatTime(h.showing_time) : "No time yet"} · {h.area}
                    </span>
                  </Link>
                  {h.visited_at && (
                    <button onClick={() => updateHome(h.id, { visited_at: null }, true)} aria-label="Mark not visited" className="flex h-11 w-11 items-center justify-center text-gray-400">
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <Sheet open={!!wrapUp} onClose={() => setWrapUp(null)} title={wrapUp ? street(wrapUp.address) : ""} tall>
        {wrapUp && (
          <div className="space-y-5">
            {isBuyer(person) && (
              <div>
                <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Your verdict</p>
                <RatingPicker value={ratingOf(wrapUp.id, person)} onChange={(v) => setRating(wrapUp.id, v)} />
              </div>
            )}
            <div className="rounded-2xl bg-white p-4">
              <p className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Quick scorecard</p>
              <Scorecard home={wrapUp} />
            </div>
            <div className="rounded-2xl bg-white p-4">
              <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Photos</p>
              <PhotoStrip homeId={wrapUp.id} />
            </div>
            <div className="rounded-2xl bg-white p-4">
              <p className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Notes</p>
              <NotesSection homeId={wrapUp.id} />
            </div>
            <button onClick={() => finish(wrapUp)} className={`${bigBtn} w-full bg-brand text-white`}>
              <CheckCircle2 className="h-5 w-5" /> Save and go to next stop
            </button>
          </div>
        )}
      </Sheet>
    </main>
  );
}
