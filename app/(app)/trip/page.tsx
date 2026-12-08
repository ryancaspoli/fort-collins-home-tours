"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarDays, CalendarPlus, Car, Heart, Loader2, Map as MapIcon, Play, RotateCcw, Sparkles } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import type { Home } from "@/lib/types";
import { TRIP_DAYS, formatTime } from "@/lib/trip";
import { formatPrice, street } from "@/lib/format";
import { googleRouteUrl } from "@/lib/maps";
import { statusInfo } from "@/lib/ui";
import { areaRuns, orderDay } from "@/lib/order";
import { HomeThumb } from "@/components/HomeCard";
import Sheet from "@/components/Sheet";
import DayPicker from "@/components/DayPicker";
import LiveDot from "@/components/LiveDot";
import BrandBar from "@/components/BrandBar";

const UNSCHEDULED = "none";

function TripCard({ home, onMove, overlay = false }: { home: Home; onMove?: () => void; overlay?: boolean }) {
  const router = useRouter();
  const { ratingOf } = useRoom();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: home.id, disabled: overlay });
  const status = statusInfo(home.showing_status);
  const time = home.showing_status === "confirmed" ? formatTime(home.showing_time) : null;

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      className={`flex select-none items-center gap-3 rounded-2xl bg-white p-2 pr-1 shadow-sm [-webkit-touch-callout:none] ${
        isDragging ? "opacity-30" : ""
      } ${overlay ? "scale-105 shadow-2xl" : ""} ${home.visited_at ? "opacity-70" : ""}`}
    >
      <div {...listeners} {...attributes} className="flex flex-1 items-center gap-3 overflow-hidden" onClick={() => router.push(`/home/${home.id}`)}>
        <HomeThumb home={home} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">
            {home.visited_at && <span className="mr-1 text-brand">✓</span>}
            {street(home.address)}
          </p>
          <div className="mt-0.5 flex items-center gap-2 whitespace-nowrap text-[13px] text-ios-gray">
            {time && <span className="rounded-md bg-green-100 px-1.5 font-bold text-green-800">{time}</span>}
            <span>{formatPrice(home.price)}</span>
            <span className="flex items-center gap-1">
              <span className={`h-2 w-2 rounded-full ${status.dot}`} />
              {time ? null : status.label}
            </span>
          </div>
        </div>
        {ratingOf(home.id, "Ryan") === "must" && ratingOf(home.id, "Madison") === "must" && (
          <Heart className="h-5 w-5 shrink-0 fill-brand text-brand" aria-label="Both Must-See" />
        )}
      </div>
      {onMove && (
        <button onClick={onMove} aria-label="Move to a day" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ios-gray active:bg-gray-100">
          <CalendarDays className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

function DropZone({ id, children, highlight }: { id: string; children: React.ReactNode; highlight: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`rounded-3xl p-2 transition-colors ${isOver ? "bg-emerald-100 ring-2 ring-brand" : highlight ? "bg-gray-200/60" : ""}`}>
      {children}
    </div>
  );
}

/** Driving minutes between consecutive stops, from the free routing service. */
function useDriveLegs(stops: Home[]) {
  const located = stops.filter((h) => h.lat != null && h.lng != null);
  const key = located.map((h) => `${h.id}@${h.lat},${h.lng}`).join("|");
  const [legs, setLegs] = useState<Record<string, number[]>>({});
  useEffect(() => {
    if (located.length < 2 || legs[key]) return;
    fetch("/api/drive", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ points: located.map((h) => ({ lat: h.lat, lng: h.lng })) }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { legs?: number[] } | null) => j?.legs && setLegs((m) => ({ ...m, [key]: j.legs! })))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // minutes from the previous located stop, keyed by home id
  const out: Record<string, number> = {};
  const l = legs[key];
  if (l) located.slice(1).forEach((h, i) => (out[h.id] = l[i]));
  return out;
}

function DaySection({ date, label, homes, dragging, onMove }: { date: string; label: string; homes: Home[]; dragging: boolean; onMove: (h: Home) => void }) {
  const { updateHome, geocodeMissing } = useRoom();
  const ordered = useMemo(() => orderDay(homes), [homes]);
  const stops = ordered.filter((h) => h.showing_status !== "unavailable");
  const legs = useDriveLegs(stops);
  const totalDrive = Object.values(legs).reduce((a, b) => a + b, 0);
  const route = googleRouteUrl(stops.map((h) => h.address));
  const confirmed = homes.filter((h) => h.showing_status === "confirmed").length;
  const custom = homes.some((h) => h.tour_order != null);
  const [optimizing, setOptimizing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function bestOrder() {
    const located = stops.filter((h) => h.lat != null);
    if (located.length < stops.length) {
      geocodeMissing();
      setMsg("Still finding some addresses. Try again in a few seconds.");
      return;
    }
    setOptimizing(true);
    setMsg(null);
    try {
      const res = await fetch("/api/drive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optimize: true, points: located.map((h) => ({ lat: h.lat, lng: h.lng })) }),
      });
      const j = (await res.json()) as { order?: number[]; error?: string };
      if (!j.order) throw new Error(j.error);
      await Promise.all(j.order.map((idx, pos) => updateHome(located[idx].id, { tour_order: pos + 1 }, true)));
      if (homes.some((h) => h.showing_time)) setMsg("Reordered for the shortest drive. Check it still fits the confirmed times.");
    } catch {
      setMsg("Couldn't reach the route service. Try again in a minute.");
    } finally {
      setOptimizing(false);
    }
  }

  return (
    <section id={`day-${date}`} className="scroll-mt-16">
      <DropZone id={date} highlight={dragging}>
        <div className="px-2 pb-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[20px] font-bold">{label}</h2>
              <p className="text-[13px] text-ios-gray">
                {homes.length === 0 ? "No homes yet" : `${homes.length} home${homes.length > 1 ? "s" : ""} · ${confirmed} confirmed`}
                {totalDrive > 0 && ` · about ${totalDrive} min driving`}
              </p>
            </div>
            {route && (
              <a href={route} target="_blank" rel="noreferrer" className="pressable flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 text-[14px] font-semibold text-white">
                <MapIcon className="h-4 w-4" /> Route
              </a>
            )}
          </div>
          {stops.length > 0 && (
            <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
              <Link href={`/tour?day=${date}`} className="pressable flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-sunset px-4 text-[14px] font-semibold text-white">
                <Play className="h-4 w-4 fill-white" /> Start tour
              </Link>
              {stops.length >= 3 && (
                <button onClick={bestOrder} disabled={optimizing} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-semibold text-brand shadow-sm">
                  {optimizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Best order
                </button>
              )}
              {custom && (
                <button
                  onClick={() => homes.forEach((h) => h.tour_order != null && updateHome(h.id, { tour_order: null }, true))}
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-medium text-gray-600 shadow-sm"
                >
                  <RotateCcw className="h-4 w-4" /> By area &amp; time
                </button>
              )}
            </div>
          )}
          {msg && <p className="mt-2 text-[13px] text-amber-700">{msg}</p>}
        </div>

        {areaRuns(ordered).map((run, ri) => (
          <div key={`${run.area}-${ri}`} className="mb-2">
            <p className="px-2 pb-1 text-[12px] font-semibold uppercase tracking-wide text-ios-gray">{run.area}</p>
            <div className="space-y-1">
              {run.homes.map((h) => (
                <div key={h.id}>
                  {legs[h.id] != null && (
                    <p className="flex items-center gap-1.5 py-1 pl-6 text-[12px] font-medium text-ios-gray">
                      <Car className="h-3.5 w-3.5" /> {legs[h.id]} min drive
                    </p>
                  )}
                  <TripCard home={h} onMove={() => onMove(h)} />
                </div>
              ))}
            </div>
          </div>
        ))}
        {homes.length === 0 && (
          <div className="flex h-16 items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 text-[14px] text-ios-gray">Drop homes here</div>
        )}
        {stops.length > 10 && <p className="px-2 pt-1 text-[12px] text-amber-700">Google Maps can route 10 stops at a time, so the route shows the first 10.</p>}
      </DropZone>
    </section>
  );
}

export default function TripPage() {
  const { homes, ratingOf, updateHome } = useRoom();
  const [dragId, setDragId] = useState<string | null>(null);
  const [moving, setMoving] = useState<Home | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const { days, unscheduled } = useMemo(() => {
    const days = TRIP_DAYS.map((d) => ({ ...d, homes: homes.filter((h) => h.tour_day === d.date) }));
    const score = (h: Home) =>
      [ratingOf(h.id, "Ryan"), ratingOf(h.id, "Madison")].reduce((s, r) => s + (r === "must" ? 2 : r === "maybe" ? 1 : r === "pass" ? -3 : 0), 0);
    const unscheduled = homes
      .filter((h) => !h.tour_day)
      .filter((h) => !(ratingOf(h.id, "Ryan") === "pass" && ratingOf(h.id, "Madison") === "pass"))
      .sort((a, b) => score(b) - score(a));
    return { days, unscheduled };
  }, [homes, ratingOf]);

  const dragging = homes.find((h) => h.id === dragId) ?? null;
  const moveTo = (h: Home, day: string | null) => {
    if (h.tour_day !== day) updateHome(h.id, { tour_day: day, tour_order: null });
  };

  function onDragStart(e: DragStartEvent) {
    setDragId(String(e.active.id));
    if ("vibrate" in navigator) navigator.vibrate?.(15);
  }
  function onDragEnd(e: DragEndEvent) {
    setDragId(null);
    if (!e.over) return;
    const target = String(e.over.id);
    const home = homes.find((h) => h.id === e.active.id);
    if (home) moveTo(home, target === UNSCHEDULED ? null : target);
  }

  return (
    <main className="px-4 pt-safe">
      <header className="pb-2 pt-4">
        <BrandBar />
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">Trip</h1>
        <p className="text-[13px] text-ios-gray">
          Press and hold a home, then drag it onto a day <LiveDot />
        </p>
      </header>

      <nav className="no-scrollbar sticky top-0 z-30 -mx-4 flex gap-2 overflow-x-auto bg-ios-bg/90 px-4 py-2 backdrop-blur-xl">
        {days.map((d) => (
          <a key={d.date} href={`#day-${d.date}`} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-semibold shadow-sm">
            {d.label}
            <span className="rounded-full bg-gray-100 px-1.5 text-[12px] text-gray-600">{d.homes.length}</span>
          </a>
        ))}
      </nav>

      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)} autoScroll>
        <div className="mt-2 space-y-4">
          {days.map((d) => (
            <DaySection key={d.date} date={d.date} label={d.label} homes={d.homes} dragging={!!dragId} onMove={setMoving} />
          ))}

          <section>
            <DropZone id={UNSCHEDULED} highlight={!!dragId}>
              <div className="px-2 pb-2">
                <h2 className="text-[20px] font-bold">Not scheduled</h2>
                <p className="text-[13px] text-ios-gray">Best matches first. Homes you both passed on are hidden.</p>
              </div>
              <div className="space-y-2">
                {unscheduled.map((h) => (
                  <TripCard key={h.id} home={h} onMove={() => setMoving(h)} />
                ))}
                {unscheduled.length === 0 && (
                  <p className="flex items-center justify-center gap-2 py-6 text-[14px] text-ios-gray">
                    <CalendarPlus className="h-4 w-4" /> Everything is on the schedule
                  </p>
                )}
              </div>
            </DropZone>
          </section>
        </div>

        <DragOverlay dropAnimation={null}>{dragging ? <TripCard home={dragging} overlay /> : null}</DragOverlay>
      </DndContext>

      <Sheet open={!!moving} onClose={() => setMoving(null)} title={moving ? street(moving.address) : ""}>
        {moving && (
          <div className="space-y-3">
            <p className="text-[15px] text-ios-gray">Pick a tour day</p>
            <DayPicker
              value={moving.tour_day}
              onChange={(d) => {
                moveTo(moving, d);
                setMoving(null);
              }}
            />
          </div>
        )}
      </Sheet>
    </main>
  );
}
