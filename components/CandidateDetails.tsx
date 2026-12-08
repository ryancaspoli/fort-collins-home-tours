"use client";

import { Sparkles } from "lucide-react";
import type { SwipeCandidate } from "@/lib/types";
import { labeledPhotos } from "@/lib/photos";
import { formatFullPrice, statsLine, street } from "@/lib/format";
import PhotoGallery from "./PhotoGallery";
import ListingLinks from "./ListingLinks";

// Photos and details for a Discover home, shown in a sheet from the Liked or Passed lists.
export default function CandidateDetails({ c }: { c: SwipeCandidate }) {
  return (
    <div className="pb-4">
      <PhotoGallery photos={labeledPhotos(c)} className="h-56" />
      <p className="mt-3 text-[26px] font-bold leading-tight">{formatFullPrice(c.price)}</p>
      <p className="text-[17px] font-medium">{street(c.address)}</p>
      <p className="text-[14px] text-ios-gray">
        {c.city ?? c.area} · {statsLine(c)}
      </p>
      {(c.highlights ?? []).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {c.highlights.map((h) => (
            <span key={h} className="inline-flex items-center gap-1 rounded-full bg-sunset-light px-2.5 py-1 text-[12px] font-semibold text-gray-800">
              <Sparkles className="h-3.5 w-3.5 text-sunset" /> {h}
            </span>
          ))}
        </div>
      )}
      {c.match_reasons.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {c.match_reasons.map((r) => (
            <span key={r} className="rounded-full bg-white px-2.5 py-1 text-[12px] font-medium text-gray-700 shadow-sm">
              {r}
            </span>
          ))}
        </div>
      )}
      <div className="mt-3">
        <ListingLinks address={c.address} zillow={c.zillow_url} realtor={c.realtor_url} original={c.listing_url} source={c.source} />
      </div>
    </div>
  );
}
