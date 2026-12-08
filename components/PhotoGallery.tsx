"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { activeRoom, roomJumps, type LabeledPhoto } from "@/lib/photos";
import ListingPhoto from "./ListingPhoto";
import PhotoDots from "./PhotoDots";
import PhotoViewer from "./PhotoViewer";
import RoomChips from "./RoomChips";

// Swipeable listing photos for the home page, with room buttons underneath.
// Tap a photo to open it full screen.
export default function PhotoGallery({ photos, className = "h-64" }: { photos: LabeledPhoto[]; className?: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);

  if (photos.length === 0) return <ListingPhoto src={null} className={`${className} w-full rounded-2xl`} iconClassName="h-12 w-12" />;

  const go = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const n = Math.max(0, Math.min(photos.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };
  const label = photos[index]?.label;

  return (
    <div>
      <div className={`relative ${className} w-full overflow-hidden rounded-2xl bg-gray-200`}>
        <div
          ref={scroller}
          className="flex h-full w-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
          }}
        >
          {photos.map((p, i) => (
            <button key={p.url} onClick={() => setViewer(i)} aria-label={`Open ${p.label ?? "photo"} full screen`} className="h-full w-full shrink-0 snap-center">
              <ListingPhoto src={p.url} lazy={i > 1} className="h-full w-full" iconClassName="h-12 w-12" />
            </button>
          ))}
        </div>
        <PhotoDots count={photos.length} index={index} />
        {label && <span className="absolute left-2.5 top-5 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-semibold text-white">{label}</span>}
        <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-semibold text-white">
          <Expand className="h-3 w-3" /> {index + 1} / {photos.length}
        </span>
        {index > 0 && (
          <button aria-label="Previous photo" onClick={() => go(index - 1)} className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white">
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        {index < photos.length - 1 && (
          <button aria-label="Next photo" onClick={() => go(index + 1)} className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white">
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>
      <RoomChips rooms={roomJumps(photos)} active={activeRoom(photos, index)} onJump={go} tone="light" className="mt-2 px-0.5 py-0.5" />
      {viewer !== null && <PhotoViewer photos={photos} start={viewer} onClose={() => setViewer(null)} />}
    </div>
  );
}
