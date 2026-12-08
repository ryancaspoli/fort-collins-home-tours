import { NextResponse } from "next/server";

/**
 * Drive times between stops using the free OSRM routing service.
 * POST { points: [{lat,lng}...], optimize?: boolean }
 *  -> { legs: minutes[], order: number[] }   (order = best visiting order when optimize is true)
 */
const OSRM = "https://router.project-osrm.org";

interface Pt {
  lat: number;
  lng: number;
}

export async function POST(req: Request) {
  let body: { points?: Pt[]; optimize?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const pts = (body.points ?? []).filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng)).slice(0, 25);
  if (pts.length < 2) return NextResponse.json({ legs: [], order: pts.map((_, i) => i) });
  const coords = pts.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");

  try {
    if (body.optimize) {
      // Keep the first stop first, let OSRM pick the fastest order for the rest.
      const url = `${OSRM}/trip/v1/driving/${coords}?source=first&roundtrip=false&overview=false`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const j = (await res.json()) as { code: string; waypoints?: { waypoint_index: number }[]; trips?: { legs: { duration: number }[] }[] };
      if (j.code !== "Ok" || !j.waypoints || !j.trips?.[0]) throw new Error(j.code);
      // waypoints[i].waypoint_index = position of input i in the trip
      const order = j.waypoints.map((w, i) => ({ i, pos: w.waypoint_index })).sort((a, b) => a.pos - b.pos).map((x) => x.i);
      const legs = j.trips[0].legs.map((l) => Math.round(l.duration / 60));
      return NextResponse.json({ legs, order });
    }
    const url = `${OSRM}/route/v1/driving/${coords}?overview=false`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const j = (await res.json()) as { code: string; routes?: { legs: { duration: number }[] }[] };
    if (j.code !== "Ok" || !j.routes?.[0]) throw new Error(j.code);
    return NextResponse.json({ legs: j.routes[0].legs.map((l) => Math.round(l.duration / 60)), order: pts.map((_, i) => i) });
  } catch {
    return NextResponse.json({ error: "Drive times are unavailable right now." }, { status: 502 });
  }
}
