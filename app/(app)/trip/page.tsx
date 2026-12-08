"use client";

import { useMemo, useState } from "react";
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
import { CalendarDays, CalendarPlus, Heart, Map as MapIcon } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import type { Area, Home } from "@/lib/types";
import { TRIP_DAYS, formatTime } from "@/lib/trip";
import { formatPrice, street } from "@/lib/format";
import { googleRouteUrl } from "@/lib/maps";
import { statusInfo } from "@/lib/ui";
import { HomeThumb } from "@/components/HomeCard";
import Sheet from "@/components/Sheet";
import DayPicker from "@/components/DayPicker";
import LiveDot from "@/components/LiveDot";
import BrandBar from "@/components/BrandBar";

const AREA_ORDER: Area[] = ["Fort Collins", "Windsor", "Other"];
const UNSCHEDULED = "none";

/** Group a day's homes by area, ordered by showing time so the route flows. */
function groupDay(homes: Home[]) {
  const byTime = (a: Home, b: Home) =>
    (a.showing_time ?? "99:99").localeCompare(b.showing_time ?? "99:99") || (a.price ?? 0) - (b.price ?? 0);
  const groups = AREA_ORDER.map((area) => ({ area, homes: homes.filter((h) => h.area === area).sort(byTime) })).filter(
    (g) => g.homes.length > 0,
  );
  groups.sort((a, b) => {
    const ta = a.homes[0].showing_time ?? "99:99";
    const tb = b.homes[0].showing_time ?? "99:99";
    return ta.localeCompare(tb) || AREA_ORDER.indexOf(a.area) - AREA_ORDER.indexOf(b.area);
  });
  return groups;
}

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
      } ${overlay ? "scale-105 shadow-2xl" : ""}`}
    >
      <div {...listeners} {...attributes} className="flex flex-1 items-center gap-3 overflow-hidden" onClick={() => router.push(`/home/${home.id}`)}>
        <HomeThumb home={home} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{street(home.address)}</p>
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
          <Heart className="h-5 w-5 shrink-0 fill-ios-green text-ios-green" aria-label="Both Must-See" />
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
    <div
      ref={setNodeRef}
      className={`rounded-3xl p-2 transition-colors ${isOver ? "bg-blue-100 ring-2 ring-ios-blue" : highlight ? "bg-gray-200/60" : ""}`}
    >
      {children}
    </div>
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

  function onDragStart(e: DragStartEvent) {
    setDragId(String(e.active.id));
    if ("vibrate" in navigator) navigator.vibrate?.(15);
  }
  function onDragEnd(e: DragEndEvent) {
    setDragId(null);
    if (!e.over) return;
    const target = String(e.over.id);
    const day = target === UNSCHEDULED ? null : target;
    const home = homes.find((h) => h.id === e.active.id);
    if (home && home.tour_day !== day) updateHome(home.id, { tour_day: day });
  }

  return (
    <main className="px-4 pt-safe">
      <header className="pb-2 pt-6">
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
          {days.map((d) => {
            const groups = groupDay(d.homes);
            const routeStops = groups.flatMap((g) => g.homes).filter((h) => h.showing_status !== "unavailable");
            const route = googleRouteUrl(routeStops.map((h) => h.address));
            const confirmed = d.homes.filter((h) => h.showing_status === "confirmed").length;
            return (
              <section key={d.date} id={`day-${d.date}`} className="scroll-mt-16">
                <DropZone id={d.date} highlight={!!dragId}>
                  <div className="flex items-center justify-between px-2 pb-2">
                    <div>
                      <h2 className="text-[20px] font-bold">{d.label}</h2>
                      <p className="text-[13px] text-ios-gray">
                        {d.homes.length === 0 ? "No homes yet" : `${d.homes.length} home${d.homes.length > 1 ? "s" : ""} · ${confirmed} confirmed`}
                      </p>
                    </div>
                    {route && (
                      <a
                        href={route}
                        target="_blank"
                        rel="noreferrer"
                        className="pressable flex h-11 items-center gap-1.5 rounded-full bg-ios-blue px-4 text-[14px] font-semibold text-white"
                      >
                        <MapIcon className="h-4 w-4" /> Open route
                      </a>
                    )}
                  </div>
                  {groups.map((g) => (
                    <div key={g.area} className="mb-2">
                      <p className="px-2 pb-1 text-[12px] font-semibold uppercase tracking-wide text-ios-gray">{g.area}</p>
                      <div className="space-y-2">
                        {g.homes.map((h) => (
                          <TripCard key={h.id} home={h} onMove={() => setMoving(h)} />
                        ))}
                      </div>
                    </div>
                  ))}
                  {d.homes.length === 0 && (
                    <div className="flex h-16 items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 text-[14px] text-ios-gray">
                      Drop homes here
                    </div>
                  )}
                  {routeStops.length > 10 && (
                    <p className="px-2 pt-1 text-[12px] text-amber-700">Google Maps can route 10 stops at a time, so the route shows the first 10.</p>
                  )}
                </DropZone>
              </section>
            );
          })}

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
                updateHome(moving.id, { tour_day: d });
                setMoving(null);
              }}
            />
          </div>
        )}
      </Sheet>
    </main>
  );
}
