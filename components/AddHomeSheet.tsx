"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste, Link2, Loader2, PencilLine } from "lucide-react";
import Sheet from "./Sheet";
import HomeForm from "./HomeForm";
import { useRoom } from "@/lib/room-store";
import type { HomeInput, ListingPreview } from "@/lib/types";
import { sourceFor } from "@/lib/listing";

const EMPTY: HomeInput = {
  url: null,
  source: null,
  address: "",
  city: null,
  area: "Fort Collins",
  neighborhood: null,
  price: null,
  beds: null,
  baths: null,
  sqft: null,
  photo_url: null,
};

export default function AddHomeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addHome, homes } = useRoom();
  const router = useRouter();
  const [link, setLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<HomeInput | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function reset() {
    setLink("");
    setDraft(null);
    setNotice(null);
    setError(null);
    setLoading(false);
  }

  function close() {
    reset();
    onClose();
  }

  async function lookup(raw: string) {
    const url = raw.trim().match(/https?:\/\/\S+/)?.[0];
    if (!url) {
      setError("Paste a link that starts with https://");
      return;
    }
    const dupe = homes.find((h) => h.url && h.url.split("?")[0] === url.split("?")[0]);
    if (dupe) {
      setError("That home is already on the list.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/unfurl?url=${encodeURIComponent(url)}`);
      const p = (await res.json()) as ListingPreview & { error?: string };
      if (!res.ok) throw new Error(p.error ?? "Couldn't read that link.");
      setDraft({
        url: p.url,
        source: p.source,
        address: p.address ?? "",
        city: p.city,
        area: p.area ?? "Fort Collins",
        neighborhood: null,
        price: p.price,
        beds: p.beds,
        baths: p.baths,
        sqft: p.sqft,
        photo_url: p.photo_url,
      });
      const missingList = [!p.address && "address", !p.price && "price", !p.beds && "beds"].filter(Boolean) as string[];
      const missingText =
        missingList.length > 1 ? `${missingList.slice(0, -1).join(", ")} and ${missingList.at(-1)}` : (missingList[0] ?? "");
      setNotice(
        missingList.length === 0
          ? "We filled in the details. Give them a quick check."
          : p.fetched
            ? `We filled in what we could. Please add the ${missingText}.`
            : `${p.source ?? "That site"} didn't let us read the listing, so please add the ${missingText}.`,
      );
    } catch (e) {
      setDraft({ ...EMPTY, url, source: sourceFor(url) });
      setNotice("Couldn't read that listing. Type in the details below.");
      void e;
    } finally {
      setLoading(false);
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setLink(text);
      if (/https?:\/\//.test(text)) lookup(text);
    } catch {
      setError("Tap and hold the box above, then choose Paste.");
    }
  }

  async function save(v: HomeInput) {
    const home = await addHome(v);
    if (home) {
      close();
      router.push(`/home/${home.id}`);
    }
  }

  return (
    <Sheet open={open} onClose={close} title={draft ? "Check details" : "Add a home"} tall={!!draft}>
      {!draft ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookup(link);
            }}
            className="space-y-3"
          >
            <div className="flex items-center gap-2 rounded-2xl bg-white px-4 shadow-sm">
              <Link2 className="h-5 w-5 shrink-0 text-ios-gray" />
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  if (/https?:\/\//.test(text)) {
                    e.preventDefault();
                    setLink(text);
                    lookup(text);
                  }
                }}
                inputMode="url"
                placeholder="Zillow, Redfin, Realtor.com or MLS link"
                className="h-14 w-full bg-transparent outline-none"
                autoCapitalize="off"
                autoCorrect="off"
              />
            </div>
            {loading ? (
              <div className="flex h-14 items-center justify-center gap-2 text-[15px] text-ios-gray">
                <Loader2 className="h-5 w-5 animate-spin" /> Reading the listing…
              </div>
            ) : link.trim() ? (
              <button className="pressable h-14 w-full rounded-2xl bg-ios-blue text-[17px] font-semibold text-white">Look it up</button>
            ) : (
              <button
                type="button"
                onClick={pasteFromClipboard}
                className="pressable flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ios-blue text-[17px] font-semibold text-white"
              >
                <ClipboardPaste className="h-5 w-5" /> Paste link
              </button>
            )}
          </form>
          {error && <p className="text-center text-[15px] text-ios-red">{error}</p>}
          <button
            onClick={() => {
              setDraft(EMPTY);
              setNotice(null);
            }}
            className="flex h-12 w-full items-center justify-center gap-2 text-[17px] text-ios-blue"
          >
            <PencilLine className="h-5 w-5" /> Enter details by hand
          </button>
        </div>
      ) : (
        <HomeForm initial={draft} submitLabel="Add home" onSubmit={save} notice={notice} />
      )}
    </Sheet>
  );
}
