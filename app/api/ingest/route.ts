import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { areaFor, sourceFor } from "@/lib/listing";

/**
 * Add candidate homes to a room's swipe deck.
 *
 * POST /api/ingest
 * Authorization: Bearer <INGEST_SECRET>
 * { "room": "CASPOLI-FOCO27", "candidates": [ { "address": "...", ... } ] }
 *
 * Duplicates (same address in the same room) are skipped, so a daily search can resend freely.
 */
interface CandidateIn {
  address?: unknown;
  city?: unknown;
  price?: unknown;
  beds?: unknown;
  baths?: unknown;
  sqft?: unknown;
  photo_url?: unknown;
  photo_urls?: unknown;
  listing_url?: unknown;
  source?: unknown;
  match_reasons?: unknown;
}

const str = (v: unknown, max = 500) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[$,\s]/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
};
const url = (v: unknown) => {
  const s = str(v, 2000);
  return s && /^https:\/\//i.test(s) ? s : null;
};

// Main photo first, then the rest; https only, no repeats, at most 15.
function photoList(c: CandidateIn): string[] {
  const list = [c.photo_url, ...(Array.isArray(c.photo_urls) ? c.photo_urls : [])].map(url).filter((u): u is string => !!u);
  return Array.from(new Set(list)).slice(0, 15);
}

function authorized(req: Request) {
  const secret = process.env.INGEST_SECRET;
  if (!secret || secret.length < 16) return false;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supaUrl || !key) return NextResponse.json({ error: "Database not configured" }, { status: 500 });
  const supabase = createClient(supaUrl, key, { auth: { persistSession: false } });

  let body: { room?: unknown; candidates?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const room = str(body.room, 64)?.toUpperCase();
  if (!room) return NextResponse.json({ error: "Missing room" }, { status: 400 });
  if (!Array.isArray(body.candidates)) return NextResponse.json({ error: "candidates must be an array" }, { status: 400 });
  if (body.candidates.length > 200) return NextResponse.json({ error: "Send at most 200 candidates at a time" }, { status: 400 });

  const { data: roomRow } = await supabase.from("rooms").select("code").eq("code", room).maybeSingle();
  if (!roomRow) return NextResponse.json({ error: `Room ${room} not found` }, { status: 404 });

  const { data: existing } = await supabase.from("swipe_candidates").select("address").eq("room", room);
  const existingAddr = new Map((existing ?? []).map((r: { address: string }) => [r.address.toLowerCase(), r.address]));
  const seen = new Set(existingAddr.keys());

  const rows = [];
  const skipped: string[] = [];
  const photoUpdates: { address: string; photo_url: string; photo_urls: string[] }[] = [];
  for (const c of body.candidates as CandidateIn[]) {
    const address = str(c.address, 200);
    if (!address) {
      skipped.push("(missing address)");
      continue;
    }
    const photos = photoList(c);
    if (seen.has(address.toLowerCase())) {
      // Already in the deck: just refresh its photos if new ones were sent.
      if (photos.length && existingAddr.has(address.toLowerCase())) {
        photoUpdates.push({ address: existingAddr.get(address.toLowerCase())!, photo_url: photos[0], photo_urls: photos });
      } else skipped.push(address);
      continue;
    }
    seen.add(address.toLowerCase());
    const city = str(c.city, 80);
    const listing = url(c.listing_url);
    rows.push({
      room,
      address,
      city,
      area: areaFor(city, address),
      price: num(c.price) != null ? Math.round(num(c.price)!) : null,
      beds: num(c.beds),
      baths: num(c.baths),
      sqft: num(c.sqft) != null ? Math.round(num(c.sqft)!) : null,
      photo_url: photos[0] ?? null,
      photo_urls: photos,
      listing_url: listing,
      source: str(c.source, 40) ?? (listing ? sourceFor(listing) : null),
      match_reasons: Array.isArray(c.match_reasons) ? c.match_reasons.map((r) => str(r, 80)).filter(Boolean).slice(0, 8) : [],
    });
  }

  if (rows.length) {
    const { error } = await supabase.from("swipe_candidates").insert(rows);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  let photosUpdated = 0;
  for (const u of photoUpdates) {
    const { error } = await supabase
      .from("swipe_candidates")
      .update({ photo_url: u.photo_url, photo_urls: u.photo_urls })
      .eq("room", room)
      .eq("address", u.address);
    if (!error) photosUpdated++;
  }
  return NextResponse.json({ added: rows.length, photos_updated: photosUpdated, skipped: skipped.length, skipped_addresses: skipped });
}
