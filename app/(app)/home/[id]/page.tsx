"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, MapPinned, Navigation, Pencil, Sparkles, Trash2 } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import { BUYERS, isBuyer, personInfo } from "@/lib/people";
import { formatFullPrice, statsLine, street } from "@/lib/format";
import { appleMapsUrl, googleMapsUrl } from "@/lib/maps";
import { ratingInfo } from "@/lib/ui";
import { MatchBadge } from "@/components/Badges";
import RatingPicker from "@/components/RatingPicker";
import ShowingEditor from "@/components/ShowingEditor";
import DayPicker from "@/components/DayPicker";
import NotesSection from "@/components/NotesSection";
import Sheet from "@/components/Sheet";
import MustHaves from "@/components/MustHaves";
import Scorecard from "@/components/Scorecard";
import PhotoStrip from "@/components/PhotoStrip";
import PhotoGallery from "@/components/PhotoGallery";
import { labeledPhotos } from "@/lib/photos";
import ListingLinks from "@/components/ListingLinks";
import HomeForm from "@/components/HomeForm";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">{title}</h2>
      <div className="rounded-2xl bg-white p-4 shadow-sm">{children}</div>
    </section>
  );
}

export default function HomeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { homes, person, ratingOf, setRating, updateHome, deleteHome, loading } = useRoom();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const home = homes.find((h) => h.id === id);

  if (!home) {
    return (
      <main className="px-4 pt-safe">
        <Link href="/homes" className="flex h-11 items-center gap-1 pt-4 text-[17px] text-brand">
          <ChevronLeft className="h-6 w-6" /> Homes
        </Link>
        {!loading && <p className="mt-16 text-center text-ios-gray">This home was removed.</p>}
      </main>
    );
  }

  const r = ratingOf(home.id, "Ryan");
  const m = ratingOf(home.id, "Madison");
  const other = BUYERS.find((b) => b !== person)!;

  const linkBtn = "pressable flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white text-[14px] font-semibold text-brand shadow-sm";

  return (
    <main className="px-4 pt-safe">
      <div className="flex items-center justify-between pt-2">
        <button onClick={() => router.back()} className="-ml-2 flex h-11 items-center gap-0.5 text-[17px] text-brand">
          <ChevronLeft className="h-7 w-7" /> Back
        </button>
        <button onClick={() => setEditing(true)} className="flex h-11 items-center gap-1 px-2 text-[17px] text-brand">
          <Pencil className="h-4 w-4" /> Edit
        </button>
      </div>

      <div className="mt-1">
        <PhotoGallery photos={labeledPhotos(home)} />
      </div>

      <div className="mt-4 px-1">
        <p className="text-[30px] font-bold leading-tight tracking-tight">{formatFullPrice(home.price)}</p>
        <p className="text-[17px] font-medium">{street(home.address)}</p>
        <p className="text-[15px] text-ios-gray">{home.address.split(",").slice(1).join(",").trim() || home.area}</p>
        <p className="mt-1 text-[15px] text-gray-700">
          {statsLine(home)} · {home.area}
          {home.neighborhood ? ` · ${home.neighborhood}` : ""}
        </p>
        {home.beds != null && home.beds < 5 && <p className="mt-1 text-[13px] font-medium text-amber-700">Under 5 bedrooms</p>}
        {(home.highlights ?? []).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {home.highlights.map((h) => (
              <span key={h} className="inline-flex items-center gap-1 rounded-full bg-sunset-light px-2.5 py-1 text-[12px] font-semibold text-gray-800">
                <Sparkles className="h-3.5 w-3.5 text-sunset" /> {h}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4">
        <ListingLinks address={home.address} zillow={home.zillow_url} realtor={home.realtor_url} original={home.url} source={home.source} />
      </div>

      <div className="mt-2 flex gap-2">
        <a href={appleMapsUrl(home.address)} target="_blank" rel="noreferrer" className={linkBtn}>
          <Navigation className="h-4 w-4" /> Apple Maps
        </a>
        <a href={googleMapsUrl(home.address)} target="_blank" rel="noreferrer" className={linkBtn}>
          <MapPinned className="h-4 w-4" /> Google
        </a>
      </div>

      <Section title={isBuyer(person) ? "Your rating" : "Ratings"}>
        {isBuyer(person) && (
          <>
            <RatingPicker value={ratingOf(home.id, person)} onChange={(v) => setRating(home.id, v)} />
            <div className="mt-3 flex items-center gap-2 text-[15px]">
              <span className={`h-2.5 w-2.5 rounded-full ${personInfo(other).color}`} />
              <span className="text-gray-600">{other}:</span>
              {(() => {
                const o = ratingOf(home.id, other);
                return o ? (
                  <span className="font-semibold">
                    {ratingInfo(o).emoji} {ratingInfo(o).label}
                  </span>
                ) : (
                  <span className="text-ios-gray">Not rated yet</span>
                );
              })()}
              <span className="ml-auto">
                <MatchBadge a={r} b={m} />
              </span>
            </div>
          </>
        )}
        {!isBuyer(person) && (
          <div className="space-y-2">
            {BUYERS.map((b) => {
              const v = ratingOf(home.id, b);
              return (
                <div key={b} className="flex items-center gap-2 text-[17px]">
                  <span className={`h-2.5 w-2.5 rounded-full ${personInfo(b).color}`} />
                  <span className="w-20 text-gray-600">{b}</span>
                  <span className="font-semibold">{v ? `${ratingInfo(v).emoji} ${ratingInfo(v).label}` : "–"}</span>
                </div>
              );
            })}
            <MatchBadge a={r} b={m} />
          </div>
        )}
      </Section>

      <Section title="Must-haves">
        <MustHaves home={home} />
      </Section>

      <Section title="After the showing">
        <Scorecard home={home} />
      </Section>

      <Section title="Photos">
        <PhotoStrip homeId={home.id} />
      </Section>

      <Section title="Showing">
        <ShowingEditor home={home} />
      </Section>

      <Section title="Tour day">
        <DayPicker value={home.tour_day} onChange={(d) => updateHome(home.id, { tour_day: d, tour_order: null })} />
      </Section>

      <Section title="Notes">
        <NotesSection homeId={home.id} />
      </Section>

      <div className="mt-8 mb-4 text-center">
        {confirmDelete ? (
          <div className="flex gap-2">
            <button onClick={() => setConfirmDelete(false)} className="h-12 flex-1 rounded-xl bg-white font-semibold shadow-sm">
              Keep it
            </button>
            <button
              onClick={async () => {
                await deleteHome(home.id);
                router.replace("/homes");
              }}
              className="h-12 flex-1 rounded-xl bg-ios-red font-semibold text-white"
            >
              Delete for everyone
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="inline-flex h-12 items-center gap-2 px-4 text-[15px] text-ios-red">
            <Trash2 className="h-4 w-4" /> Remove this home
          </button>
        )}
        <p className="mt-2 text-[12px] text-ios-gray">Added by {home.added_by ?? "someone"}</p>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Edit home" tall>
        <HomeForm
          initial={home}
          submitLabel="Save"
          onSubmit={async (v) => {
            await updateHome(home.id, v);
            setEditing(false);
          }}
        />
      </Sheet>
    </main>
  );
}
