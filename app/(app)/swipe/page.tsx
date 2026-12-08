"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, Heart, Info, RotateCcw, Sparkles, Star, Undo2, X } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import { useSwipeDeck } from "@/lib/swipe-store";
import ListingPhoto from "@/components/ListingPhoto";
import PhotoDots from "@/components/PhotoDots";
import { activeRoom, labeledPhotos, listingPhotos, roomJumps } from "@/lib/photos";
import RoomChips from "@/components/RoomChips";
import Sheet from "@/components/Sheet";
import CandidateDetails from "@/components/CandidateDetails";
import ListingLinks from "@/components/ListingLinks";
import { BUYERS, isBuyer, personInfo } from "@/lib/people";
import { formatFullPrice, statsLine, street } from "@/lib/format";
import { haptic } from "@/lib/ui";
import type { SwipeCandidate, SwipeDirection } from "@/lib/types";

const THRESHOLD_X = 110;
const THRESHOLD_UP = 120;

function CandidateCard({
  c,
  otherVote,
  otherName,
  onSwipe,
  flyOut,
}: {
  c: SwipeCandidate;
  otherVote: SwipeDirection | null;
  otherName: string;
  onSwipe: (d: SwipeDirection) => void;
  flyOut: SwipeDirection | null;
}) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const start = useRef<{ x: number; y: number } | null>(null);
  const labeled = labeledPhotos(c);
  const photos = labeled.map((p) => p.url);
  const rooms = roomJumps(labeled);
  const [photo, setPhoto] = useState(0);
  const [showInfo, setShowInfo] = useState(false);

  const out =
    flyOut === "right" ? "translate(140%, 0) rotate(20deg)" : flyOut === "left" ? "translate(-140%, 0) rotate(-20deg)" : flyOut === "up" ? "translate(0, -130%)" : null;
  const transform = out ?? `translate(${drag.x}px, ${Math.min(drag.y, 40)}px) rotate(${drag.x / 18}deg)`;

  const likeO = Math.max(0, Math.min(1, drag.x / THRESHOLD_X));
  const nopeO = Math.max(0, Math.min(1, -drag.x / THRESHOLD_X));
  const superO = Math.max(0, Math.min(1, -drag.y / THRESHOLD_UP)) * (Math.abs(drag.x) < 60 ? 1 : 0);

  return (
    <div
      className={`absolute inset-0 touch-none select-none overflow-hidden rounded-[28px] bg-gray-900 shadow-xl ${drag.active ? "" : "transition-transform duration-300 ease-out"}`}
      style={{ transform }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("a,button")) return;
        start.current = { x: e.clientX, y: e.clientY };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setDrag({ x: 0, y: 0, active: true });
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
      }}
      onPointerUp={(e) => {
        if (!start.current) return;
        start.current = null;
        const { x, y } = drag;
        setDrag({ x: 0, y: 0, active: false });
        // A tap (not a drag) flips photos: left third goes back, the rest goes forward.
        if (Math.abs(x) < 8 && Math.abs(y) < 8 && photos.length > 1) {
          const rect = e.currentTarget.getBoundingClientRect();
          const back = e.clientX - rect.left < rect.width / 3;
          setPhoto((p) => (back ? Math.max(0, p - 1) : Math.min(photos.length - 1, p + 1)));
          return;
        }
        if (y < -THRESHOLD_UP && Math.abs(x) < THRESHOLD_X) onSwipe("up");
        else if (x > THRESHOLD_X) onSwipe("right");
        else if (x < -THRESHOLD_X) onSwipe("left");
      }}
      onPointerCancel={() => {
        start.current = null;
        setDrag({ x: 0, y: 0, active: false });
      }}
    >
      <ListingPhoto src={photos[photo]} className="h-full w-full" />
      <PhotoDots count={photos.length} index={photo} />
      <RoomChips rooms={rooms} active={activeRoom(labeled, photo)} onJump={setPhoto} className="absolute inset-x-3 top-6 z-10" />
      {/* Load the next photo early so flipping feels instant. */}
      {photos[photo + 1] && <link rel="preload" as="image" href={photos[photo + 1]} referrerPolicy="no-referrer" />}

      <span className="absolute left-5 top-6 -rotate-12 rounded-xl border-4 border-emerald-400 px-3 py-1 text-[28px] font-black tracking-wider text-emerald-400" style={{ opacity: likeO }}>
        LIKE
      </span>
      <span className="absolute right-5 top-6 rotate-12 rounded-xl border-4 border-red-400 px-3 py-1 text-[28px] font-black tracking-wider text-red-400" style={{ opacity: nopeO }}>
        PASS
      </span>
      <span className="absolute inset-x-0 bottom-1/2 mx-auto w-max rounded-xl border-4 border-orange-300 px-3 py-1 text-[28px] font-black tracking-wider text-orange-300" style={{ opacity: superO }}>
        SUPER LIKE
      </span>

      {otherVote && otherVote !== "left" && (
        <span className="absolute left-4 flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[13px] font-semibold text-gray-900 shadow" style={{ opacity: 1 - Math.max(likeO, nopeO), top: rooms.length > 1 ? 64 : 24 }}>
          {otherVote === "up" ? <Star className="h-4 w-4 fill-sunset text-sunset" /> : <Heart className="h-4 w-4 fill-brand text-brand" />}
          {otherName} {otherVote === "up" ? "super-liked" : "liked"} this
        </span>
      )}

      <div
        className={`absolute inset-x-0 bottom-0 px-4 pb-3 pt-10 text-white ${
          showInfo ? "bg-black/75 pt-4 backdrop-blur-sm" : "bg-gradient-to-t from-black/80 via-black/50 to-transparent"
        }`}
      >
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[20px] font-bold leading-tight drop-shadow">{formatFullPrice(c.price)}</p>
            <p className="truncate text-[13px] font-medium text-white/90 drop-shadow">
              {street(c.address)} · {statsLine(c)}
            </p>
          </div>
          <button
            aria-label={showInfo ? "Hide details" : "Show details"}
            onClick={() => setShowInfo((v) => !v)}
            className="-mb-1 -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-full ${showInfo ? "bg-white text-gray-900" : "bg-white/25 text-white"}`}>
              {showInfo ? <ChevronDown className="h-5 w-5" /> : <Info className="h-5 w-5" />}
            </span>
          </button>
        </div>
        {showInfo && (
          <div className="mt-2">
            <p className="text-[13px] text-white/80">{c.city ?? c.area}</p>
            {(c.highlights ?? []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {c.highlights.map((h) => (
                  <span key={h} className="inline-flex items-center gap-1 rounded-full bg-sunset/90 px-2.5 py-1 text-[12px] font-semibold">
                    <Sparkles className="h-3.5 w-3.5" /> {h}
                  </span>
                ))}
              </div>
            )}
            {c.match_reasons.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {c.match_reasons.map((r) => (
                  <span key={r} className="rounded-full bg-white/20 px-2.5 py-1 text-[12px] font-medium">
                    {r}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-3">
              <ListingLinks address={c.address} zillow={c.zillow_url} realtor={c.realtor_url} original={c.listing_url} source={c.source} tone="dark" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SwipePage() {
  const router = useRouter();
  const { room, person, refresh } = useRoom();
  const { candidates, swipes, loading, swipe, undo } = useSwipeDeck(room, person, refresh);
  const [flyOut, setFlyOut] = useState<SwipeDirection | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [matched, setMatched] = useState<SwipeCandidate | null>(null);
  const busy = useRef(false);
  const [showPassed, setShowPassed] = useState(false);
  const [showLiked, setShowLiked] = useState(false);
  const [details, setDetails] = useState<SwipeCandidate | null>(null);
  const [rescued, setRescued] = useState<string[]>([]);

  const other = BUYERS.find((b) => b !== person) ?? "Madison";
  const voteOf = (cid: string, voter: string) => swipes.find((s) => s.candidate_id === cid && s.voter === voter)?.direction ?? null;

  // My queue: homes I haven't swiped yet. Ones my partner liked come first.
  const queue = useMemo(() => {
    const mine = new Set(swipes.filter((s) => s.voter === person).map((s) => s.candidate_id));
    const partnerLiked = new Set(swipes.filter((s) => s.voter !== person && s.direction !== "left").map((s) => s.candidate_id));
    return candidates
      .filter((c) => !mine.has(c.id))
      .sort(
        (a, b) =>
          Number(rescued.includes(b.id)) - Number(rescued.includes(a.id)) ||
          Number(partnerLiked.has(b.id)) - Number(partnerLiked.has(a.id)) ||
          b.added_at.localeCompare(a.added_at),
      );
  }, [candidates, swipes, person, rescued]);

  // Homes I passed on that aren't on the touring list, newest pass first.
  const passed = useMemo(() => {
    const mine = swipes.filter((s) => s.voter === person && s.direction === "left");
    return mine
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((s) => candidates.find((c) => c.id === s.candidate_id))
      .filter((c): c is SwipeCandidate => !!c && !c.home_id);
  }, [candidates, swipes, person]);

  // Homes I liked or super-liked, newest first, and homes my partner liked that I haven't swiped yet.
  const liked = useMemo(
    () =>
      swipes
        .filter((s) => s.voter === person && s.direction !== "left")
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((s) => ({ c: candidates.find((x) => x.id === s.candidate_id), super: s.direction === "up" }))
        .filter((x): x is { c: SwipeCandidate; super: boolean } => !!x.c),
    [candidates, swipes, person],
  );
  const partnerPicks = useMemo(() => {
    const mine = new Set(swipes.filter((s) => s.voter === person).map((s) => s.candidate_id));
    return swipes
      .filter((s) => s.voter !== person && s.direction !== "left" && !mine.has(s.candidate_id))
      .map((s) => ({ c: candidates.find((x) => x.id === s.candidate_id), super: s.direction === "up" }))
      .filter((x): x is { c: SwipeCandidate; super: boolean } => !!x.c && !x.c.home_id);
  }, [candidates, swipes, person]);

  // Where a home I liked stands.
  function likeStatus(c: SwipeCandidate) {
    if (c.home_id) return { text: "On touring list", tone: "bg-brand text-white" };
    const theirs = voteOf(c.id, other);
    if (theirs === "left") return { text: `${other} passed`, tone: "bg-gray-200 text-gray-600" };
    return { text: `Waiting on ${other}`, tone: "bg-sunset-light text-gray-800" };
  }

  function reviewNow(c: SwipeCandidate) {
    haptic();
    setRescued((r) => [c.id, ...r.filter((x) => x !== c.id)]);
    setShowLiked(false);
  }

  async function lookAgain(c: SwipeCandidate) {
    haptic();
    setRescued((r) => [c.id, ...r.filter((x) => x !== c.id)]);
    setHistory((h) => h.filter((x) => x !== c.id));
    await undo(c.id);
    setShowPassed(false);
  }

  const top = queue[0];
  const next = queue[1];
  const matches = candidates.filter((c) => c.home_id).length;

  async function decide(d: SwipeDirection) {
    if (!top || busy.current) return;
    busy.current = true;
    haptic();
    setFlyOut(d);
    const c = top;
    await new Promise((r) => setTimeout(r, 260));
    setFlyOut(null);
    setHistory((h) => [...h, c.id]);
    busy.current = false;
    const isMatch = await swipe(c.id, d);
    if (isMatch) setMatched(c);
  }

  async function undoLast() {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    await undo(last);
  }

  // The realtor doesn't swipe; show where things stand instead.
  if (!isBuyer(person)) {
    return (
      <main className="px-4 pt-safe">
        <button onClick={() => router.back()} className="-ml-2 flex h-11 items-center pt-2 text-[17px] text-brand">
          <ChevronLeft className="h-7 w-7" /> Back
        </button>
        <h1 className="text-[34px] font-bold tracking-tight">Discover</h1>
        <p className="mb-4 text-[15px] text-ios-gray">Ryan and Madison swipe on these. Matches go straight to the touring list.</p>
        <ul className="overflow-hidden rounded-2xl bg-white shadow-sm">
          {candidates.map((c) => (
            <li key={c.id} className="flex items-center gap-3 border-b border-ios-separator px-4 py-3 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{street(c.address)}</span>
                <span className="block text-[12px] text-ios-gray">{formatFullPrice(c.price)} · {statsLine(c)}</span>
              </span>
              {BUYERS.map((b) => {
                const v = voteOf(c.id, b);
                return (
                  <span key={b} className={`flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-bold text-white ${personInfo(b).color}`} title={`${b}: ${v ?? "not yet"}`}>
                    {v === "right" ? "♥" : v === "up" ? "★" : v === "left" ? "✕" : b[0]}
                  </span>
                );
              })}
            </li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <main className="flex h-[calc(100dvh-env(safe-area-inset-bottom)-64px)] flex-col px-4 pt-safe">
      <div className="flex items-center justify-between pt-2">
        <button onClick={() => router.back()} className="-ml-2 flex h-11 items-center text-[17px] text-brand">
          <ChevronLeft className="h-7 w-7" /> Back
        </button>
        <Link href="/trip" className="flex h-11 items-center gap-1 text-[15px] font-medium text-brand">
          <Heart className="h-4 w-4 fill-brand" /> {matches} on touring list
        </Link>
      </div>
      <div className="flex items-baseline justify-between">
        <h1 className="text-[28px] font-bold tracking-tight">Discover</h1>
        <span className="flex items-center gap-3 text-[13px] text-ios-gray">
          {liked.length + partnerPicks.length > 0 && (
            <button onClick={() => setShowLiked(true)} className="flex h-11 items-center gap-1 font-semibold text-brand">
              <Heart className="h-4 w-4" /> Liked ({liked.length})
              {partnerPicks.length > 0 && <span className="ml-0.5 h-2 w-2 rounded-full bg-sunset" />}
            </button>
          )}
          {passed.length > 0 && (
            <button onClick={() => setShowPassed(true)} className="flex h-11 items-center gap-1 font-semibold text-brand">
              <Undo2 className="h-4 w-4" /> Passed ({passed.length})
            </button>
          )}
        </span>
      </div>
      <p className="mb-3 text-[13px] text-ios-gray">{queue.length > 0 ? `${queue.length} to go. ` : ""}Tap the photo to see more. Right to like, left to pass, up to super-like. Both like it, or one super-like, and it&apos;s on the list.</p>

      <div className="relative flex-1">
        {loading ? (
          <div className="absolute inset-0 animate-pulse rounded-[28px] bg-gray-200" />
        ) : top ? (
          <>
            {next && (
              <div className="absolute inset-0 scale-[0.95] overflow-hidden rounded-[28px] bg-gray-300 opacity-80">
                <ListingPhoto src={listingPhotos(next)[0]} className="h-full w-full" />
              </div>
            )}
            <CandidateCard key={top.id} c={top} otherVote={voteOf(top.id, other)} otherName={other} onSwipe={decide} flyOut={flyOut} />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center rounded-[28px] bg-white px-8 text-center shadow-sm">
            <Sparkles className="h-10 w-10 text-sunset" />
            <p className="mt-3 text-[20px] font-bold">You&apos;re all caught up</p>
            <p className="mt-1 text-[15px] text-ios-gray">
              {candidates.length === 0 ? "New homes like your favorites will show up here." : `${matches} home${matches === 1 ? "" : "s"} made the touring list so far.`}
            </p>
            {matches > 0 && (
              <Link href="/trip" className="pressable mt-4 inline-flex h-12 items-center rounded-2xl bg-brand px-5 font-semibold text-white">
                See the touring list
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-4 py-4">
        <button onClick={undoLast} disabled={!history.length} aria-label="Undo last swipe" className="pressable flex h-12 w-12 items-center justify-center rounded-full bg-white text-gray-500 shadow-md disabled:opacity-30">
          <RotateCcw className="h-5 w-5" />
        </button>
        <button onClick={() => decide("left")} disabled={!top} aria-label="Pass" className="pressable flex h-16 w-16 items-center justify-center rounded-full bg-white text-ios-red shadow-md disabled:opacity-30">
          <X className="h-8 w-8" strokeWidth={3} />
        </button>
        <button onClick={() => decide("up")} disabled={!top} aria-label="Super-like" className="pressable flex h-14 w-14 items-center justify-center rounded-full bg-white text-sunset shadow-md disabled:opacity-30">
          <Star className="h-7 w-7 fill-sunset" />
        </button>
        <button onClick={() => decide("right")} disabled={!top} aria-label="Like" className="pressable flex h-16 w-16 items-center justify-center rounded-full bg-brand text-white shadow-md disabled:opacity-30">
          <Heart className="h-8 w-8 fill-white" />
        </button>
      </div>

      {matched && (
        <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-brand/95 px-8 text-center text-white">
          <div>
            <Heart className="mx-auto h-16 w-16 fill-sunset text-sunset" />
            <p className="mt-4 text-[34px] font-bold">It&apos;s a match!</p>
            <p className="mt-2 text-[17px] text-white/90">{street(matched.address)} is on your touring list as a Must-See.</p>
            <div className="mt-8 flex flex-col gap-3">
              <button onClick={() => setMatched(null)} className="pressable h-14 rounded-2xl bg-white text-[17px] font-semibold text-brand">
                Keep swiping
              </button>
              <Link href="/trip" className="flex h-12 items-center justify-center text-[17px] font-medium text-white">
                Schedule it on the Trip tab
              </Link>
            </div>
          </div>
        </div>
      )}
      <Sheet open={showLiked} onClose={() => setShowLiked(false)} title="Liked homes" tall>
        {partnerPicks.length > 0 && (
          <>
            <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">{other} liked these, waiting on you</h3>
            <ul className="mb-5 space-y-2">
              {partnerPicks.map(({ c, super: sup }) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-white p-2 shadow-sm">
                  <button onClick={() => setDetails(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <ListingPhoto src={listingPhotos(c)[0]} className="h-16 w-20 shrink-0 rounded-xl" iconClassName="h-6 w-6" lazy />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{street(c.address)}</span>
                      <span className="block truncate text-[12px] text-ios-gray">
                        {formatFullPrice(c.price)} · {statsLine(c)}
                      </span>
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-semibold text-sunset">
                        {sup ? <Star className="h-3 w-3 fill-sunset" /> : <Heart className="h-3 w-3 fill-sunset" />} {other} {sup ? "super-liked" : "liked"}
                      </span>
                    </span>
                  </button>
                  <button onClick={() => reviewNow(c)} className="pressable h-11 shrink-0 rounded-xl bg-brand px-3 text-[14px] font-semibold text-white">
                    Swipe now
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Your likes</h3>
        {liked.length === 0 ? (
          <p className="pb-4 text-[15px] text-ios-gray">Homes you swipe right or up on will show up here.</p>
        ) : (
          <ul className="space-y-2 pb-4">
            {liked.map(({ c, super: sup }) => {
              const st = likeStatus(c);
              const inner = (
                <>
                  <ListingPhoto src={listingPhotos(c)[0]} className="h-16 w-20 shrink-0 rounded-xl" iconClassName="h-6 w-6" lazy />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-[15px] font-semibold">
                      {sup && <Star className="h-3.5 w-3.5 shrink-0 fill-sunset text-sunset" />}
                      <span className="truncate">{street(c.address)}</span>
                    </span>
                    <span className="block truncate text-[12px] text-ios-gray">
                      {formatFullPrice(c.price)} · {statsLine(c)}
                    </span>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.tone}`}>{st.text}</span>
                  </span>
                </>
              );
              return (
                <li key={c.id}>
                  {c.home_id ? (
                    <Link href={`/home/${c.home_id}`} className="flex items-center gap-3 rounded-2xl bg-white p-2 shadow-sm">
                      {inner}
                    </Link>
                  ) : (
                    <button onClick={() => setDetails(c)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 text-left shadow-sm">
                      {inner}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Sheet>
      <Sheet open={!!details} onClose={() => setDetails(null)} title={details ? street(details.address) : ""} tall>
        {details && <CandidateDetails c={details} />}
      </Sheet>
      <Sheet open={showPassed} onClose={() => setShowPassed(false)} title="Homes you passed on">
        <p className="mb-3 text-[14px] text-ios-gray">Changed your mind? Tap Look again to put a home back on top of your deck.</p>
        <ul className="space-y-2 pb-4">
          {passed.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-white p-2 shadow-sm">
              <button onClick={() => setDetails(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <ListingPhoto src={listingPhotos(c)[0]} className="h-16 w-20 shrink-0 rounded-xl" iconClassName="h-6 w-6" lazy />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{street(c.address)}</span>
                  <span className="block truncate text-[12px] text-ios-gray">
                    {formatFullPrice(c.price)} · {statsLine(c)}
                  </span>
                </span>
              </button>
              <button onClick={() => lookAgain(c)} className="pressable h-11 shrink-0 rounded-xl bg-brand px-3 text-[14px] font-semibold text-white">
                Look again
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </main>
  );
}
