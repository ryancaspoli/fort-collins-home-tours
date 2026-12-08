"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

/** iOS-style bottom sheet. */
export default function Sheet({
  open,
  onClose,
  title,
  children,
  tall = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  tall?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={`absolute inset-x-0 bottom-0 mx-auto flex max-w-lg animate-sheet-up flex-col rounded-t-3xl bg-ios-bg pb-safe shadow-2xl ${
          tall ? "h-[92dvh]" : "max-h-[92dvh]"
        }`}
      >
        <div className="flex justify-center pt-2">
          <div className="h-1.5 w-10 rounded-full bg-gray-300" />
        </div>
        <div className="flex items-center justify-between px-4 pb-2 pt-1">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full text-ios-gray active:bg-gray-200"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200">
              <X className="h-4 w-4" strokeWidth={3} />
            </span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-6">{children}</div>
      </div>
    </div>
  );
}
