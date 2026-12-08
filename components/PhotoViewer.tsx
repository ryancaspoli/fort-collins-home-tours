"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { activeRoom, roomJumps, type LabeledPhoto } from "@/lib/photos";
import RoomChips from "./RoomChips";

// Full-screen photo viewer. Pinch or double-tap to zoom, drag to look around while zoomed,
// swipe sideways to change photos, or jump to a room with the buttons at the bottom.
export default function PhotoViewer({
  photos,
  start,
  onClose,
}: {
  photos: LabeledPhoto[];
  start: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(start);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; scale: number; x: number; y: number; sx: number; sy: number; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const rooms = roomJumps(photos);
  const photo = photos[index];

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  });

  function go(i: number) {
    setIndex(Math.max(0, Math.min(photos.length - 1, i)));
    setView({ scale: 1, x: 0, y: 0 });
  }

  const dist = () => {
    const [a, b] = Array.from(pointers.current.values());
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-2 pt-safe">
        <button aria-label="Close photos" onClick={onClose} className="flex h-11 w-11 items-center justify-center">
          <X className="h-7 w-7" />
        </button>
        <span className="text-[15px] font-semibold">
          {photo?.label ? `${photo.label} · ` : ""}
          {index + 1} / {photos.length}
        </span>
        <span className="w-11" />
      </div>

      <div
        className="relative flex-1 touch-none select-none overflow-hidden"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          gesture.current = {
            dist: pointers.current.size === 2 ? dist() : 0,
            scale: view.scale,
            x: view.x,
            y: view.y,
            sx: e.clientX,
            sy: e.clientY,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId) || !gesture.current) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const g = gesture.current;
          if (pointers.current.size === 2 && g.dist > 0) {
            g.moved = true;
            setView((v) => ({ ...v, scale: Math.min(4, Math.max(1, (g.scale * dist()) / g.dist)) }));
          } else if (pointers.current.size === 1) {
            const dx = e.clientX - g.sx;
            const dy = e.clientY - g.sy;
            if (Math.abs(dx) > 6 || Math.abs(dy) > 6) g.moved = true;
            if (view.scale > 1) setView((v) => ({ ...v, x: g.x + dx, y: g.y + dy }));
          }
        }}
        onPointerUp={(e) => {
          const g = gesture.current;
          const wasPinch = pointers.current.size === 2;
          pointers.current.delete(e.pointerId);
          if (!g) return;
          if (wasPinch) {
            // Keep the other finger's gesture going from where the pinch left off.
            const rest = Array.from(pointers.current.values())[0];
            gesture.current = rest ? { ...g, dist: 0, x: view.x, y: view.y, sx: rest.x, sy: rest.y } : null;
            if (view.scale <= 1.02) setView({ scale: 1, x: 0, y: 0 });
            return;
          }
          gesture.current = null;
          const dx = e.clientX - g.sx;
          if (view.scale === 1 && Math.abs(dx) > 60) {
            go(index + (dx < 0 ? 1 : -1));
            return;
          }
          if (!g.moved) {
            const now = Date.now();
            if (now - lastTap.current < 300) {
              setView((v) => (v.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: 2.5, x: 0, y: 0 }));
              lastTap.current = 0;
            } else lastTap.current = now;
          }
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          gesture.current = null;
        }}
      >
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.url}
            alt={photo.label ?? ""}
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain transition-transform duration-75"
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          />
        )}
        {index > 0 && view.scale === 1 && (
          <button
            aria-label="Previous photo"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => go(index - 1)}
            className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        {index < photos.length - 1 && view.scale === 1 && (
          <button
            aria-label="Next photo"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => go(index + 1)}
            className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      <div className="px-3 pb-safe pt-2">
        <RoomChips rooms={rooms} active={activeRoom(photos, index)} onJump={go} tone="glass" className="pb-3" />
        <p className="pb-2 text-center text-[12px] text-white/50">Pinch or double-tap to zoom</p>
      </div>
    </div>
  );
}
