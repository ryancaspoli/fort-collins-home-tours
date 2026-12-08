"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import type { Photo } from "@/lib/types";
import Sheet from "./Sheet";

/** Snap photos during a showing. Opens the camera on phones. */
export default function PhotoStrip({ homeId }: { homeId: string }) {
  const { photosFor, photoUrl, uploadPhoto, deletePhoto, person } = useRoom();
  const photos = photosFor(homeId);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [open, setOpen] = useState<Photo | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files) return;
    const list = Array.from(files).slice(0, 10);
    setBusy(list.length);
    for (const f of list) {
      await uploadPhoto(homeId, f);
      setBusy((n) => n - 1);
    }
  }

  return (
    <div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        <button
          onClick={() => input.current?.click()}
          className="pressable flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-emerald-50 text-[13px] font-semibold text-brand"
        >
          {busy > 0 ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
          {busy > 0 ? `Uploading ${busy}` : "Add photo"}
        </button>
        {photos
          .slice()
          .reverse()
          .map((p) => (
            <button key={p.id} onClick={() => setOpen(p)} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(p.path)} alt={`Photo by ${p.author}`} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
      </div>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `Photo by ${open.author}` : ""}>
        {open && (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(open.path)} alt="" className="w-full rounded-2xl" />
            {open.author === person && (
              <button
                onClick={() => {
                  deletePhoto(open);
                  setOpen(null);
                }}
                className="flex h-12 w-full items-center justify-center gap-2 text-[15px] text-ios-red"
              >
                <Trash2 className="h-4 w-4" /> Delete photo
              </button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
