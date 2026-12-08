"use client";

import { useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import type { Area, HomeInput } from "@/lib/types";
import { KNOWN_NEIGHBORHOODS, areaFor } from "@/lib/listing";

const AREAS: Area[] = ["Fort Collins", "Windsor", "Other"];

const toNum = (s: string) => {
  const v = Number(s.replace(/[$,\s]/g, ""));
  return s.trim() === "" || Number.isNaN(v) ? null : v;
};

export default function HomeForm({
  initial,
  submitLabel,
  onSubmit,
  notice,
}: {
  initial: HomeInput;
  submitLabel: string;
  onSubmit: (v: HomeInput) => Promise<void>;
  notice?: string | null;
}) {
  const [address, setAddress] = useState(initial.address);
  const [area, setArea] = useState<Area>(initial.area);
  const [areaTouched, setAreaTouched] = useState(false);
  const [neighborhood, setNeighborhood] = useState(initial.neighborhood ?? "");
  const [price, setPrice] = useState(initial.price?.toLocaleString("en-US") ?? "");
  const [beds, setBeds] = useState(initial.beds?.toString() ?? "");
  const [baths, setBaths] = useState(initial.baths?.toString() ?? "");
  const [sqft, setSqft] = useState(initial.sqft?.toString() ?? "");
  const [photo, setPhoto] = useState(initial.photo_url ?? "");
  const [url, setUrl] = useState(initial.url ?? "");
  const [busy, setBusy] = useState(false);

  const bedsNum = toNum(beds);
  const canSave = address.trim().length > 3 && !busy;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setBusy(true);
    await onSubmit({
      address: address.trim(),
      city: initial.city,
      area,
      neighborhood: neighborhood.trim() || null,
      price: toNum(price),
      beds: bedsNum,
      baths: toNum(baths),
      sqft: toNum(sqft),
      photo_url: photo.trim() || null,
      url: url.trim() || null,
      source: initial.source,
    });
    setBusy(false);
  }

  const field = "h-12 w-full bg-transparent px-4 outline-none placeholder:text-gray-400";
  const row = "flex items-center border-b border-ios-separator last:border-0";
  const label = "w-28 shrink-0 pl-4 text-[15px] text-gray-500";

  return (
    <form onSubmit={save} className="space-y-5">
      {notice && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-[14px] text-emerald-900">{notice}</p>}

      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" referrerPolicy="no-referrer" className="h-44 w-full rounded-2xl object-cover" onError={() => setPhoto("")} />
      )}

      <div className="overflow-hidden rounded-2xl bg-white">
        <div className={row}>
          <input
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              if (!areaTouched) setArea(areaFor(null, e.target.value));
            }}
            placeholder="Address (123 Main St, Fort Collins)"
            className={field}
            autoComplete="street-address"
            required
          />
        </div>
        <div className="p-2">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1">
            {AREAS.map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => {
                  setArea(a);
                  setAreaTouched(true);
                }}
                className={`h-10 rounded-lg text-[14px] font-semibold ${area === a ? "bg-white shadow-sm" : "text-gray-500"}`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white">
        <div className={row}>
          <span className={label}>Price</span>
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" placeholder="$650,000" className={field} />
        </div>
        <div className={row}>
          <span className={label}>Beds</span>
          <input value={beds} onChange={(e) => setBeds(e.target.value)} inputMode="decimal" placeholder="5" className={field} />
        </div>
        <div className={row}>
          <span className={label}>Baths</span>
          <input value={baths} onChange={(e) => setBaths(e.target.value)} inputMode="decimal" placeholder="3" className={field} />
        </div>
        <div className={row}>
          <span className={label}>Sq ft</span>
          <input value={sqft} onChange={(e) => setSqft(e.target.value)} inputMode="numeric" placeholder="3,200" className={field} />
        </div>
        <div className={row}>
          <span className={label}>Neighborhood</span>
          <input
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            list="neighborhoods"
            placeholder="Optional"
            className={field}
          />
          <datalist id="neighborhoods">
            {KNOWN_NEIGHBORHOODS.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
      </div>

      {bedsNum != null && bedsNum < 5 && (
        <p className="flex items-center gap-2 px-1 text-[14px] text-amber-700">
          <AlertTriangle className="h-4 w-4" /> Under 5 bedrooms. You can still save it.
        </p>
      )}

      <div className="overflow-hidden rounded-2xl bg-white">
        <div className={row}>
          <span className={label}>Photo</span>
          <input value={photo} onChange={(e) => setPhoto(e.target.value)} inputMode="url" placeholder="Photo link (optional)" className={field} />
        </div>
        <div className={row}>
          <span className={label}>Listing</span>
          <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="Listing link (optional)" className={field} />
        </div>
      </div>

      <button
        disabled={!canSave}
        className="pressable flex h-14 w-full items-center justify-center rounded-2xl bg-brand text-[17px] font-semibold text-white disabled:opacity-40"
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : submitLabel}
      </button>
    </form>
  );
}
