"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import type { Home } from "@/lib/types";
import { TRIP_DAYS } from "@/lib/trip";
import { orderDay } from "@/lib/order";
import { formatPrice, statsLine, street } from "@/lib/format";
import { HomeThumb } from "@/components/HomeCard";
import { MatchBadge, RatingChip, StatusBadge } from "@/components/Badges";
import BrandBar from "@/components/BrandBar";
import type { Pin } from "@/components/HomesMap";

const HomesMap = dynamic(() => import("@/components/HomesMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-gray-200" /> });

/** Pin colors: differ in lightness too, so they read without color vision. */
const LEGEND = [
  { key: "match", label: "Both Must-See", color: "#1D4A3A" },
  { key: "must", label: "One Must-See", color: "#E07A2F" },
  { key: "maybe", label: "Maybe", color: "#E8B93C" },
  { key: "new", label: "Not rated", color: "#5B7FA6" },
  { key: "pass", label: "Pass", color: "#A3A3AD" },
] as const;

export default function MapPage() {
  const { homes, ratingOf, geocodeMissing } = useRoom();
  const [day, setDay] = useState<string | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (homes.some((h) => h.lat == null)) geocodeMissing();
  }, [homes, geocodeMissing]);

  const colorOf = (h: Home) => {
    const r = ratingOf(h.id, "Ryan");
    const m = ratingOf(h.id, "Madison");
    if (r === "must" && m === "must") return LEGEND[0].color;
    if (r === "must" || m === "must") return LEGEND[1].color;
    if (r === "maybe" || m === "maybe") return LEGEND[2].color;
    if (r === "pass" || m === "pass") return LEGEND[4].color;
    return LEGEND[3].color;
  };

  const { pins, route } = useMemo(() => {
    if (day === "all") return { pins: homes.map((h) => ({ home: h, color: colorOf(h) }) as Pin), route: [] as [number, number][] };
    const ordered = orderDay(homes.filter((h) => h.tour_day === day));
    return {
      pins: ordered.map((h, i) => ({ home: h, color: colorOf(h), label: String(i + 1) }) as Pin),
      route: ordered.filter((h) => h.lat != null).map((h) => [h.lat!, h.lng!] as [number, number]),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homes, day, ratingOf]);

  const sel = homes.find((h) => h.id === selected) ?? null;
  const missing = pins.filter((p) => p.home.lat == null).length;

  return (
    <main className="flex h-[calc(100dvh-env(safe-area-inset-bottom)-64px)] flex-col pt-safe">
      <div className="px-4 pt-4">
        <BrandBar />
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">Map</h1>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2">
        {[{ date: "all", short: "All homes" }, ...TRIP_DAYS.map((d) => ({ date: d.date, short: d.label }))].map((d) => (
          <button
            key={d.date}
            onClick={() => {
              setDay(d.date);
              setSelected(null);
            }}
            className={`h-9 shrink-0 rounded-full px-4 text-[14px] font-medium ${day === d.date ? "bg-brand text-white" : "bg-white text-gray-700 shadow-sm"}`}
          >
            {d.short}
          </button>
        ))}
      </div>

      <div className="relative mx-4 mb-2 flex-1 overflow-hidden rounded-2xl shadow-sm">
        <HomesMap pins={pins} route={route} selectedId={selected} onSelect={setSelected} />

        <div className="pointer-events-none absolute left-2 top-2 z-[500] flex flex-col gap-1 rounded-xl bg-white/90 p-2 text-[11px] shadow-sm backdrop-blur">
          {LEGEND.map((l) => (
            <span key={l.key} className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-2 border-white" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </div>

        {missing > 0 && (
          <p className="absolute inset-x-2 top-2 z-[500] ml-auto w-max max-w-[60%] rounded-xl bg-white/90 px-3 py-2 text-[12px] text-gray-600 shadow-sm">
            Finding {missing} address{missing > 1 ? "es" : ""}…
          </p>
        )}

        {sel && (
          <Link href={`/home/${sel.id}`} className="absolute inset-x-2 bottom-2 z-[500] flex animate-fade-in items-center gap-3 rounded-2xl bg-white p-2 pr-3 shadow-lg">
            <HomeThumb home={sel} className="h-16 w-16" />
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold">{formatPrice(sel.price)}</span>
              <span className="block truncate text-[14px] font-medium">{street(sel.address)}</span>
              <span className="block truncate text-[12px] text-ios-gray">{statsLine(sel)}</span>
              <span className="mt-1 flex flex-wrap gap-1">
                <RatingChip person="Ryan" rating={ratingOf(sel.id, "Ryan")} />
                <RatingChip person="Madison" rating={ratingOf(sel.id, "Madison")} />
                <MatchBadge a={ratingOf(sel.id, "Ryan")} b={ratingOf(sel.id, "Madison")} />
                <StatusBadge home={sel} />
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-ios-gray" />
          </Link>
        )}
      </div>
    </main>
  );
}
