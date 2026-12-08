import { ExternalLink } from "lucide-react";
import { realtorUrl, zillowUrl } from "@/lib/maps";

// Zillow and Realtor.com buttons for a listing, plus the original listing when it came from elsewhere.
export default function ListingLinks({
  address,
  zillow,
  realtor,
  original,
  source,
  tone = "light",
}: {
  address: string;
  zillow?: string | null;
  realtor?: string | null;
  original?: string | null;
  source?: string | null;
  tone?: "light" | "dark";
}) {
  const btn =
    tone === "dark"
      ? "flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/15 px-2 text-[13px] font-semibold text-white"
      : "pressable flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-2 text-[14px] font-semibold text-brand shadow-sm";
  const host = original ? safeHost(original) : "";
  const showOriginal = original && !host.endsWith("zillow.com") && !host.endsWith("realtor.com");
  return (
    <div className="flex gap-2">
      <a href={zillowUrl({ zillow_url: zillow, address })} target="_blank" rel="noreferrer" className={btn}>
        <ExternalLink className="h-4 w-4 shrink-0" /> Zillow
      </a>
      <a href={realtorUrl({ realtor_url: realtor, address })} target="_blank" rel="noreferrer" className={btn}>
        <ExternalLink className="h-4 w-4 shrink-0" /> Realtor.com
      </a>
      {showOriginal && (
        <a href={original!} target="_blank" rel="noreferrer" className={btn}>
          <ExternalLink className="h-4 w-4 shrink-0" /> <span className="truncate">{shortSource(source, host)}</span>
        </a>
      )}
    </div>
  );
}

function safeHost(u: string) {
  try {
    return new URL(u).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function shortSource(source: string | null | undefined, host: string) {
  if (source && source.length <= 14) return source;
  if (source?.startsWith("MLS")) return "MLS";
  return host.replace(/^www\./, "").split(".")[0] || "Listing";
}
