import { NextResponse } from "next/server";
import { addressFromUrl, areaFor, sourceFor, statsFromText } from "@/lib/listing";
import type { ListingPreview } from "@/lib/types";


const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

function isSafePublicUrl(u: URL): boolean {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  // Block raw IP addresses (v4 and v6) so this can't be used to probe private networks.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[")) return false;
  return host.includes(".");
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function readMeta(html: string): Record<string, string> {
  const meta: Record<string, string> = {};
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? "");
    }
    const key = (attrs.property ?? attrs.name ?? attrs.itemprop)?.toLowerCase();
    if (key && attrs.content && !(key in meta)) meta[key] = attrs.content;
  }
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
  if (title) meta["html:title"] = decodeEntities(title.trim());
  return meta;
}

type Json = unknown;

/** Walk JSON-LD blocks looking for real-estate fields. */
function readJsonLd(html: string) {
  const found: {
    address?: string;
    city?: string;
    price?: number;
    beds?: number;
    baths?: number;
    sqft?: number;
    image?: string;
  } = {};
  const blocks = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  const visit = (node: Json, depth: number) => {
    if (depth > 8 || node == null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((n) => visit(n, depth + 1));
    const o = node as Record<string, Json>;
    const addr = o.address as Record<string, Json> | undefined;
    if (addr && typeof addr === "object" && typeof addr.streetAddress === "string" && !found.address) {
      const city = typeof addr.addressLocality === "string" ? addr.addressLocality : "";
      const state = typeof addr.addressRegion === "string" ? addr.addressRegion : "";
      const zip = typeof addr.postalCode === "string" ? addr.postalCode : "";
      found.address = [addr.streetAddress, city, `${state} ${zip}`.trim()].filter(Boolean).join(", ");
      found.city = city || undefined;
    }
    const n = (v: Json) => {
      if (typeof v === "number") return v;
      if (typeof v === "string" && /^[\d,.]+$/.test(v)) return Number(v.replace(/,/g, ""));
      if (v && typeof v === "object" && "value" in (v as Record<string, Json>)) return n((v as Record<string, Json>).value);
      return undefined;
    };
    found.beds ??= n(o.numberOfBedrooms) ?? n(o.numberOfRooms);
    found.baths ??= n(o.numberOfBathroomsTotal) ?? n(o.numberOfFullBathrooms);
    found.sqft ??= n(o.floorSize);
    const offers = o.offers as Record<string, Json> | undefined;
    if (offers && typeof offers === "object") found.price ??= n(offers.price);
    if (!found.image) {
      if (typeof o.image === "string") found.image = o.image;
      else if (Array.isArray(o.image) && typeof o.image[0] === "string") found.image = o.image[0];
    }
    for (const v of Object.values(o)) if (v && typeof v === "object") visit(v, depth + 1);
  };
  for (const b of blocks) {
    const body = b.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
    try {
      visit(JSON.parse(body), 0);
    } catch {
      /* ignore malformed blocks */
    }
  }
  return found;
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url")?.trim() ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return NextResponse.json({ error: "That doesn't look like a link." }, { status: 400 });
  }
  if (!isSafePublicUrl(target)) {
    return NextResponse.json({ error: "That link can't be read." }, { status: 400 });
  }

  const fromUrl = addressFromUrl(target.toString());
  const preview: ListingPreview = {
    url: target.toString(),
    source: sourceFor(target.toString()),
    address: fromUrl?.address ?? null,
    city: fromUrl?.city ?? null,
    area: null,
    price: null,
    beds: null,
    baths: null,
    sqft: null,
    photo_url: null,
    fetched: false,
  };

  try {
    const res = await fetch(target, {
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9" },
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });
    if (res.ok && (res.headers.get("content-type") ?? "").includes("html")) {
      const html = (await res.text()).slice(0, 2_000_000);
      const meta = readMeta(html);
      const ld = readJsonLd(html);
      const text = [meta["og:title"], meta["og:description"], meta["description"], meta["twitter:title"], meta["twitter:description"], meta["html:title"]]
        .filter(Boolean)
        .join(" | ");
      const stats = statsFromText(text);

      preview.fetched = true;
      preview.address = ld.address ?? preview.address;
      preview.city = ld.city ?? preview.city;
      preview.price = ld.price ?? stats.price;
      preview.beds = ld.beds ?? stats.beds;
      preview.baths = ld.baths ?? stats.baths;
      preview.sqft = ld.sqft ?? stats.sqft;
      const img = meta["og:image"] ?? meta["og:image:url"] ?? meta["twitter:image"] ?? ld.image;
      if (img) {
        try {
          preview.photo_url = new URL(img, target).toString();
        } catch {
          /* ignore bad image urls */
        }
      }
      if (!preview.address) {
        // Many sites title pages "123 Main St, Fort Collins, CO 80525 | Site"
        const title = meta["og:title"] ?? meta["html:title"] ?? "";
        const m = title.match(/^([^|•]+?,\s*[A-Za-z .]+,\s*[A-Z]{2}\s*\d{5})/);
        if (m) preview.address = m[1].trim();
      }
    }
  } catch {
    // Site blocked us or timed out. We still return what the link itself told us.
  }

  preview.area = preview.address || preview.city ? areaFor(preview.city, preview.address) : null;
  return NextResponse.json(preview);
}
