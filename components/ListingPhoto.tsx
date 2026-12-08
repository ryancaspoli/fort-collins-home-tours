"use client";

import { useState } from "react";
import { House } from "lucide-react";

// Listing photos are hotlinked from other sites. Many of them refuse requests that
// carry our site as the referrer, so send none, and fall back to a house icon if the
// photo still won't load.
export default function ListingPhoto({
  src,
  className = "",
  iconClassName = "h-20 w-20",
  lazy = false,
}: {
  src: string | null | undefined;
  className?: string;
  iconClassName?: string;
  lazy?: boolean;
}) {
  // Try the photo directly first; if the host blocks it, retry through our server.
  const [stage, setStage] = useState<{ src: string | null | undefined; n: number }>({ src, n: 0 });
  const n = stage.src === src ? stage.n : 0;
  if (!src || n >= 2) {
    return (
      <div className={`${className} flex items-center justify-center bg-gradient-to-br from-brand to-brand-dark`}>
        <House className={`${iconClassName} text-white/40`} />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={n === 0 ? src : `/api/img?url=${encodeURIComponent(src)}`}
      alt=""
      draggable={false}
      referrerPolicy="no-referrer"
      loading={lazy ? "lazy" : undefined}
      onError={() => setStage({ src, n: n + 1 })}
      className={`${className} object-cover`}
    />
  );
}
