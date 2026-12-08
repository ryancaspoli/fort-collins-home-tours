"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ListingPhoto from "./ListingPhoto";
import PhotoDots from "./PhotoDots";

// Swipeable listing photos for the home page. Swipe sideways on a phone,
// or use the arrows on a bigger screen.
export default function PhotoGallery({ photos, className = "h-64" }: { photos: string[]; className?: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  if (photos.length <= 1) {
    return <ListingPhoto src={photos[0]} className={`${className} w-full rounded-2xl`} iconClassName="h-12 w-12" />;
  }

  const go = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const n = Math.max(0, Math.min(photos.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div className={`relative ${className} w-full overflow-hidden rounded-2xl bg-gray-200`}>
      <div
        ref={scroller}
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {photos.map((src, i) => (
          <div key={src} className="h-full w-full shrink-0 snap-center">
            <ListingPhoto src={src} lazy={i > 1} className="h-full w-full" iconClassName="h-12 w-12" />
          </div>
        ))}
      </div>
      <PhotoDots count={photos.length} index={index} />
      <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-semibold text-white">
        {index + 1} / {photos.length}
      </span>
      {index > 0 && (
        <button
          aria-label="Previous photo"
          onClick={() => go(index - 1)}
          className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}
      {index < photos.length - 1 && (
        <button
          aria-label="Next photo"
          onClick={() => go(index + 1)}
          className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}
