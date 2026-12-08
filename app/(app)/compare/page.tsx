"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import type { Home } from "@/lib/types";
import { formatFullPrice, formatPrice, street } from "@/lib/format";
import { scoreHome } from "@/lib/criteria";
import { dayLabel, formatTime } from "@/lib/trip";
import { ratingInfo, statusInfo } from "@/lib/ui";
import { HomeThumb } from "@/components/HomeCard";
import { scoreAverage, SCORE_KEYS } from "@/components/Scorecard";

type Best = "low" | "high";

interface Row {
  label: string;
  value: (h: Home) => string;
  num?: (h: Home) => number | null;
  best?: Best;
}

export default function ComparePage() {
  const router = useRouter();
  const { homes, compareIds, setCompareIds, ratingOf, scorecardOf, notesFor, criteria } = useRoom();
  const [ids, setIds] = useState<string[]>([]);

  // Start from the homes picked on the Homes tab, else the three best-rated.
  useEffect(() => {
    if (ids.length || homes.length === 0) return;
    if (compareIds?.length) {
      setIds(compareIds);
      return;
    }
    const score = (h: Home) =>
      [ratingOf(h.id, "Ryan"), ratingOf(h.id, "Madison")].reduce((s, r) => s + (r === "must" ? 2 : r === "maybe" ? 1 : r === "pass" ? -3 : 0), 0);
    setIds(
      homes
        .slice()
        .sort((a, b) => score(b) - score(a))
        .slice(0, 3)
        .map((h) => h.id),
    );
  }, [homes, compareIds, ids.length, ratingOf]);

  // Leave "pick homes" mode when this page closes.
  useEffect(() => () => setCompareIds(null), [setCompareIds]);

  const picked = ids.map((id) => homes.find((h) => h.id === id)).filter((h): h is Home => !!h);
  const toggle = (id: string) => setIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= 3 ? [...l.slice(1), id] : [...l, id]));

  const rows = useMemo<Row[]>(() => {
    const ppsf = (h: Home) => (h.price && h.sqft ? Math.round(h.price / h.sqft) : null);
    const avgAll = (h: Home) => {
      const a = [scoreAverage(scorecardOf(h.id, "Ryan")), scoreAverage(scorecardOf(h.id, "Madison"))].filter((x): x is number => x != null);
      return a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null;
    };
    const ratingText = (h: Home, p: "Ryan" | "Madison") => {
      const v = ratingOf(h.id, p);
      return v ? `${ratingInfo(v).emoji} ${ratingInfo(v).label}` : "–";
    };
    const count = (h: Home, kind: "highlight" | "dealbreaker") => notesFor(h.id).filter((n) => n.kind === kind).length;
    return [
      { label: "Price", value: (h) => formatFullPrice(h.price), num: (h) => h.price, best: "low" },
      { label: "Beds", value: (h) => (h.beds != null ? String(h.beds) : "–"), num: (h) => h.beds, best: "high" },
      { label: "Baths", value: (h) => (h.baths != null ? String(h.baths) : "–"), num: (h) => h.baths, best: "high" },
      { label: "Sq ft", value: (h) => (h.sqft != null ? h.sqft.toLocaleString("en-US") : "–"), num: (h) => h.sqft, best: "high" },
      { label: "Price per sq ft", value: (h) => (ppsf(h) != null ? `$${ppsf(h)}` : "–"), num: ppsf, best: "low" },
      { label: "Area", value: (h) => (h.neighborhood ? `${h.area} · ${h.neighborhood}` : h.area) },
      { label: "Ryan", value: (h) => ratingText(h, "Ryan") },
      { label: "Madison", value: (h) => ratingText(h, "Madison") },
      { label: "Scorecard average", value: (h) => (avgAll(h) != null ? `${avgAll(h)} ★` : "–"), num: avgAll, best: "high" },
      ...SCORE_KEYS.map<Row>((k) => ({
        label: k.label,
        value: (h) => {
          const v = [scorecardOf(h.id, "Ryan")?.[k.key], scorecardOf(h.id, "Madison")?.[k.key]].filter((x): x is number => x != null);
          return v.length ? `${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} ★` : "–";
        },
      })),
      {
        label: "Must-haves",
        value: (h) => {
          const m = scoreHome(h, criteria);
          return m.total ? `${m.met} of ${m.total}` : "–";
        },
        num: (h) => scoreHome(h, criteria).met,
        best: "high",
      },
      { label: "Highlights", value: (h) => String(count(h, "highlight")), num: (h) => count(h, "highlight"), best: "high" },
      { label: "Dealbreakers", value: (h) => String(count(h, "dealbreaker")), num: (h) => count(h, "dealbreaker"), best: "low" },
      {
        label: "Showing",
        value: (h) =>
          h.showing_status === "confirmed" ? [dayLabel(h.tour_day), formatTime(h.showing_time)].filter(Boolean).join(" ") || "Confirmed" : statusInfo(h.showing_status).label,
      },
    ];
  }, [ratingOf, scorecardOf, notesFor, criteria]);

  const isBest = (row: Row, h: Home) => {
    if (!row.num || !row.best || picked.length < 2) return false;
    const vals = picked.map((p) => row.num!(p)).filter((v): v is number => v != null);
    const v = row.num(h);
    if (v == null || vals.length < 2 || new Set(vals).size === 1) return false;
    return row.best === "low" ? v === Math.min(...vals) : v === Math.max(...vals);
  };

  const cols = { gridTemplateColumns: `repeat(${Math.max(picked.length, 1)}, minmax(0, 1fr))` };

  return (
    <main className="px-4 pt-safe">
      <button onClick={() => router.back()} className="-ml-2 flex h-11 items-center pt-2 text-[17px] text-brand">
        <ChevronLeft className="h-7 w-7" /> Back
      </button>
      <h1 className="text-[34px] font-bold leading-tight tracking-tight">Compare</h1>
      <p className="text-[13px] text-ios-gray">Pick up to 3 homes. The best value in each row is highlighted.</p>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {homes.map((h) => (
          <button
            key={h.id}
            onClick={() => toggle(h.id)}
            className={`h-9 shrink-0 rounded-full px-3 text-[13px] font-medium ${ids.includes(h.id) ? "bg-brand text-white" : "bg-white text-gray-700 shadow-sm"}`}
          >
            {street(h.address)}
          </button>
        ))}
      </div>

      {picked.length === 0 ? (
        <p className="mt-16 text-center text-[15px] text-ios-gray">Pick homes above to compare them.</p>
      ) : (
        <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm">
          <div className="grid gap-2 border-b border-ios-separator p-3" style={cols}>
            {picked.map((h) => (
              <Link key={h.id} href={`/home/${h.id}`} className="min-w-0">
                <HomeThumb home={h} className="aspect-square h-auto w-full" />
                <span className="mt-1 block truncate text-[13px] font-semibold">{street(h.address)}</span>
                <span className="block text-[13px] text-ios-gray">{formatPrice(h.price)}</span>
              </Link>
            ))}
          </div>
          {rows.map((row) => (
            <div key={row.label} className="border-b border-ios-separator px-3 py-2 last:border-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ios-gray">{row.label}</p>
              <div className="mt-0.5 grid gap-2" style={cols}>
                {picked.map((h) => (
                  <span key={h.id} className={`min-w-0 break-words text-[14px] ${isBest(row, h) ? "font-bold text-brand" : "text-gray-800"}`}>
                    {row.value(h)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
