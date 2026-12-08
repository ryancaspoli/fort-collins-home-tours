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
  photo_labels?: unknown;
  highlights?: unknown;
  zillow_url?: unknown;
  realtor_url?: unknown;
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

// Photos in order with their room labels; https only, no repeats, at most 15.
// photo_labels lines up with photo_urls. A photo_url not in photo_urls goes first, unlabeled.
function photoList(c: CandidateIn): { urls: string[]; labels: string[] } {
  const urls = Array.isArray(c.photo_urls) ? c.photo_urls : [];
  const labels = Array.isArray(c.photo_labels) ? c.photo_labels : [];
  const pairs: [unknown, unknown][] = urls.map((u, i) => [u, labels[i]]);
  if (c.photo_url && !urls.includes(c.photo_url)) pairs.unshift([c.photo_url, null]);
  const out = { urls: [] as string[], labels: [] as string[] };
  for (const [u, l] of pairs) {
    const good = url(u);
    if (!good || out.urls.includes(good) || out.urls.length >= 15) continue;
    out.urls.push(good);
    out.labels.push(str(l, 40) ?? "");
  }
  return out;
}

// Only accept links that really point at that site.
const siteUrl = (v: unknown, domain: string) => {
  const s = url(v);
  if (!s) return null;
  try {
    const host = new URL(s).hostname.toLowerCase();
    return host === domain || host.endsWith(`.${domain}`) ? s : null;
  } catch {
    return null;
  }
};

const tags = (v: unknown, max: number) =>
  Array.isArray(v) ? v.map((r) => str(r, 80)).filter((r): r is string => !!r).slice(0, max) : [];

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
  const photoUpdates: { address: string; photo_url: string; photo_urls: string[]; photo_labels: string[]; highlights: string[]; zillow_url: string | null; realtor_url: string | null }[] = [];
  for (const c of body.candidates as CandidateIn[]) {
    const address = str(c.address, 200);
    if (!address) {
      skipped.push("(missing address)");
      continue;
    }
    const photos = photoList(c);
    if (seen.has(address.toLowerCase())) {
      // Already in the deck: just refresh its photos if new ones were sent.
      if (photos.urls.length && existingAddr.has(address.toLowerCase())) {
        photoUpdates.push({
          address: existingAddr.get(address.toLowerCase())!,
          photo_url: photos.urls[0],
          photo_urls: photos.urls,
          photo_labels: photos.labels,
          highlights: tags(c.highlights, 6),
          zillow_url: siteUrl(c.zillow_url, "zillow.com"),
          realtor_url: siteUrl(c.realtor_url, "realtor.com"),
        });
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
      photo_url: photos.urls[0] ?? null,
      photo_urls: photos.urls,
      photo_labels: photos.labels,
      highlights: tags(c.highlights, 6),
      zillow_url: siteUrl(c.zillow_url, "zillow.com"),
      realtor_url: siteUrl(c.realtor_url, "realtor.com"),
      listing_url: listing,
      source: str(c.source, 40) ?? (listing ? sourceFor(listing) : null),
      match_reasons: tags(c.match_reasons, 8),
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
      .update({ photo_url: u.photo_url, photo_urls: u.photo_urls, photo_labels: u.photo_labels, highlights: u.highlights, ...(u.zillow_url ? { zillow_url: u.zillow_url } : {}), ...(u.realtor_url ? { realtor_url: u.realtor_url } : {}) })
      .eq("room", room)
      .eq("address", u.address);
    if (!error) photosUpdated++;
  }
  return NextResponse.json({ added: rows.length, photos_updated: photosUpdated, skipped: skipped.length, skipped_addresses: skipped });
}
