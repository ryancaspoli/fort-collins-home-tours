import { NextResponse } from "next/server";

/**
 * Address -> map coordinates. Uses the free US Census geocoder first,
 * then OpenStreetMap's Nominatim as a backup. No API keys needed.
 */
const UA = "CaspoliHomePlanner/1.0 (house tour planner)";

async function census(address: string) {
  const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=${encodeURIComponent(address)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const j = (await res.json()) as { result?: { addressMatches?: { coordinates: { x: number; y: number } }[] } };
  const m = j.result?.addressMatches?.[0];
  return m ? { lat: m.coordinates.y, lng: m.coordinates.x } : null;
}

async function nominatim(address: string) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(address)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const j = (await res.json()) as { lat: string; lon: string }[];
  return j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon) } : null;
}

export async function GET(req: Request) {
  let address = new URL(req.url).searchParams.get("address")?.trim() ?? "";
  if (!address || address.length > 200) return NextResponse.json({ error: "Missing address" }, { status: 400 });
  // Most homes are in Colorado; help short addresses ("123 Main St") resolve.
  if (!/\bCO\b|colorado/i.test(address)) address += ", CO";
  for (const fn of [census, nominatim]) {
    try {
      const pt = await fn(address);
      if (pt) return NextResponse.json(pt, { headers: { "Cache-Control": "public, max-age=86400" } });
    } catch {
      /* try the next one */
    }
  }
  return NextResponse.json({ error: "Address not found" }, { status: 404 });
}
