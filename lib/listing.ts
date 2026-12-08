import type { Area } from "./types";

/** Cities around Fort Collins / Windsor that show up in listing links. */
const KNOWN_CITIES = [
  "Fort Collins",
  "Windsor",
  "Timnath",
  "Loveland",
  "Severance",
  "Wellington",
  "Laporte",
  "Bellvue",
  "Johnstown",
  "Greeley",
  "Berthoud",
  "Eaton",
  "Milliken",
  "Evans",
  "Ault",
];

const FORT_COLLINS_ZIPS = new Set(["80521", "80522", "80523", "80524", "80525", "80526", "80527", "80528"]);
const WINDSOR_ZIPS = new Set(["80550", "80551"]);

export function areaFor(city: string | null | undefined, address?: string | null): Area {
  const text = `${city ?? ""} ${address ?? ""}`.toLowerCase();
  if (text.includes("windsor")) return "Windsor";
  if (text.includes("fort collins") || text.includes("ft collins") || text.includes("ft. collins")) return "Fort Collins";
  const zip = text.match(/\b(80\d{3})\b/)?.[1];
  if (zip && WINDSOR_ZIPS.has(zip)) return "Windsor";
  if (zip && FORT_COLLINS_ZIPS.has(zip)) return "Fort Collins";
  return "Other";
}

export function sourceFor(url: string): string | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.endsWith("zillow.com")) return "Zillow";
    if (host.endsWith("redfin.com")) return "Redfin";
    if (host.endsWith("realtor.com")) return "Realtor.com";
    if (host.endsWith("homes.com")) return "Homes.com";
    if (host.endsWith("trulia.com")) return "Trulia";
    return "MLS";
  } catch {
    return null;
  }
}

const words = (s: string) => s.replace(/-/g, " ").replace(/\s+/g, " ").trim();

function cityFromDashed(dashed: string): { city: string | null; before: string; after: string } {
  const lower = dashed.toLowerCase();
  // Prefer the city name closest to the end (street names can contain city words).
  let best: { city: string; idx: number } | null = null;
  for (const c of KNOWN_CITIES) {
    const key = `-${c.toLowerCase().replace(/ /g, "-")}-`;
    const idx = lower.lastIndexOf(key);
    if (idx >= 0 && (!best || idx > best.idx)) best = { city: c, idx };
  }
  if (!best) return { city: null, before: dashed, after: "" };
  const cityLen = best.city.length + 2;
  return {
    city: best.city,
    before: dashed.slice(0, best.idx),
    after: dashed.slice(best.idx + cityLen),
  };
}

/**
 * Pull a street address out of the link itself. Works even when the listing
 * site blocks us from reading the page (Zillow and Realtor.com often do).
 */
export function addressFromUrl(rawUrl: string): { address: string; city: string | null } | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);

  // zillow.com/homedetails/1234-Main-St-Fort-Collins-CO-80525/12345_zpid/
  if (host.endsWith("zillow.com")) {
    const i = segments.indexOf("homedetails");
    const slug = i >= 0 ? segments[i + 1] : undefined;
    if (!slug) return null;
    const m = slug.match(/^(.*)-([A-Z]{2})-(\d{5})$/i);
    if (!m) return { address: words(slug), city: null };
    const { city, before } = cityFromDashed(`${m[1]}-`);
    if (city) return { address: `${words(before)}, ${city}, ${m[2].toUpperCase()} ${m[3]}`, city };
    return { address: `${words(m[1])}, ${m[2].toUpperCase()} ${m[3]}`, city: null };
  }

  // redfin.com/CO/Fort-Collins/1234-Main-St-80525/home/12345
  if (host.endsWith("redfin.com")) {
    if (segments.length >= 3 && /^[A-Z]{2}$/i.test(segments[0])) {
      const state = segments[0].toUpperCase();
      const city = words(segments[1]);
      const m = segments[2].match(/^(.*)-(\d{5})$/);
      const streetPart = words(m ? m[1] : segments[2]).replace(/\bUnit\b/i, "Unit");
      return { address: `${streetPart}, ${city}, ${state}${m ? ` ${m[2]}` : ""}`, city };
    }
    return null;
  }

  // realtor.com/realestateandhomes-detail/1234-Main-St_Fort-Collins_CO_80525_M12345-67890
  if (host.endsWith("realtor.com")) {
    const i = segments.indexOf("realestateandhomes-detail");
    const slug = i >= 0 ? segments[i + 1] : undefined;
    if (!slug) return null;
    const parts = slug.split("_");
    if (parts.length >= 4) {
      const city = words(parts[1]);
      return { address: `${words(parts[0])}, ${city}, ${parts[2].toUpperCase()} ${parts[3]}`, city };
    }
    return null;
  }

  // homes.com/property/1234-main-st-fort-collins-co/abc123/
  if (host.endsWith("homes.com")) {
    const i = segments.indexOf("property");
    const slug = i >= 0 ? segments[i + 1] : undefined;
    if (!slug) return null;
    const m = slug.match(/^(.*)-([a-z]{2})(?:-(\d{5}))?$/i);
    if (!m) return null;
    const { city, before } = cityFromDashed(`${m[1]}-`);
    const titled = (s: string) => words(s).replace(/\b\w/g, (c) => c.toUpperCase());
    if (city) return { address: `${titled(before)}, ${city}, ${m[2].toUpperCase()}${m[3] ? ` ${m[3]}` : ""}`, city };
    return null;
  }

  return null;
}

/** Find price / beds / baths / sqft in free text like a page title or description. */
export function statsFromText(text: string) {
  const t = text.replace(/\s+/g, " ");
  const num = (s: string) => Number(s.replace(/,/g, ""));

  let price: number | null = null;
  const pm = t.match(/\$\s?([\d,]+(?:\.\d+)?)\s*([KkMm])?\b/);
  if (pm) {
    let v = num(pm[1]);
    if (pm[2]?.toLowerCase() === "k") v *= 1_000;
    if (pm[2]?.toLowerCase() === "m") v *= 1_000_000;
    if (v >= 10_000) price = Math.round(v);
  }
  const bm = t.match(/(\d+(?:\.\d+)?)\s*(?:bd|bds|beds?|bedrooms?|br)\b/i);
  const am = t.match(/(\d+(?:\.\d+)?)\s*(?:ba|baths?|bathrooms?)\b/i);
  const sm = t.match(/([\d,]{3,})\s*(?:sq\.?\s?ft|sqft|square\s?feet|sf)\b/i);

  return {
    price,
    beds: bm ? num(bm[1]) : null,
    baths: am ? num(am[1]) : null,
    sqft: sm ? num(sm[1]) : null,
  };
}

export const KNOWN_NEIGHBORHOODS = [
  "Old Town",
  "Midtown",
  "Southeast FC",
  "Southwest FC",
  "Northeast FC",
  "Harmony Corridor",
  "Timnath",
  "Water Valley",
  "Highland Meadows",
  "Raindance",
  "Poudre Heights",
  "Windsor East",
  "Windsor West",
];
