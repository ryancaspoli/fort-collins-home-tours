"use client";

import { useRef, useState, type ReactNode } from "react";

export interface SwipeAction {
  label: string;
  icon?: ReactNode;
  className: string;
  onClick: () => void;
}

const ACTION_W = 76;

/** Swipe left to reveal action buttons, like iOS Mail. */
export default function SwipeRow({
  actions,
  children,
  onTap,
}: {
  actions: SwipeAction[];
  children: ReactNode;
  onTap?: () => void;
}) {
  const max = actions.length * ACTION_W;
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; base: number; lock: "h" | "v" | null } | null>(null);
  const moved = useRef(false);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, base: x, lock: null };
    moved.current = false;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = start.current;
    if (!s) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.lock) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.lock = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
    }
    if (s.lock === "v") return;
    moved.current = true;
    setDragging(true);
    setX(Math.max(-max - 24, Math.min(0, s.base + dx)));
  };
  const onTouchEnd = () => {
    setDragging(false);
    if (start.current?.lock === "h") setX((cur) => (cur < -max / 2 ? -max : 0));
    start.current = null;
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-white shadow-sm">
      <div className="absolute inset-y-0 right-0 flex" style={{ width: max }}>
        {actions.map((a) => (
          <button
            key={a.label}
            onClick={() => {
              a.onClick();
              setX(0);
            }}
            className={`flex flex-1 flex-col items-center justify-center gap-1 text-[12px] font-semibold text-white ${a.className}`}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </div>
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={() => {
          if (moved.current) return;
          if (x !== 0) return setX(0);
          onTap?.();
        }}
        className={`relative cursor-pointer bg-white ${dragging ? "" : "transition-transform duration-300 ease-out"}`}
        style={{ transform: `translateX(${x}px)` }}
      >
        {children}
      </div>
    </div>
  );
}
