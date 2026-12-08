import { NextResponse } from "next/server";

// Fetches a listing photo on the server and passes it through, so photo hosts that
// block hotlinking from other websites still show up in the app.

const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const MAX_BYTES = 10 * 1024 * 1024;

function isSafePublicUrl(u: URL): boolean {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[")) return false;
  return host.includes(".");
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url");
  let target: URL;
  try {
    target = new URL(raw ?? "");
  } catch {
    return new NextResponse("Bad url", { status: 400 });
  }
  if (!isSafePublicUrl(target)) return new NextResponse("Bad url", { status: 400 });

  let res: Response;
  try {
    res = await fetch(target, {
      headers: { "User-Agent": UA, Accept: "image/avif,image/webp,image/*,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return new NextResponse("Fetch failed", { status: 502 });
  }
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) return new NextResponse("Not an image", { status: 502 });
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES) return new NextResponse("Too large", { status: 413 });

  const body = await res.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return new NextResponse("Too large", { status: 413 });
  return new NextResponse(body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable",
    },
  });
}
