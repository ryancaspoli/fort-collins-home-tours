"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimePostgresChangesPayload, SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";
import { street } from "./format";
import type { Person, Swipe, SwipeCandidate, SwipeDirection } from "./types";

const key = (s: { candidate_id: string; voter: string }) => `${s.candidate_id}:${s.voter}`;

/** Both liked it, or anyone super-liked it. */
export function isMatch(votes: Swipe[]) {
  if (votes.some((v) => v.direction === "up")) return true;
  const liked = new Set(votes.filter((v) => v.direction !== "left").map((v) => v.voter));
  return liked.has("Ryan") && liked.has("Madison");
}

export function useSwipeDeck(room: string, person: Person, onPromoted?: () => void) {
  const supabase = getSupabase() as SupabaseClient;
  const [candidates, setCandidates] = useState<SwipeCandidate[]>([]);
  const [swipes, setSwipes] = useState<Swipe[]>([]);
  const [loading, setLoading] = useState(true);
  const swipesRef = useRef<Swipe[]>([]);
  swipesRef.current = swipes;
  const candRef = useRef<SwipeCandidate[]>([]);
  candRef.current = candidates;

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([
      supabase.from("swipe_candidates").select("*").eq("room", room).order("added_at", { ascending: false }),
      supabase.from("swipes").select("*").eq("room", room),
    ]);
    if (c.data) setCandidates((c.data as SwipeCandidate[]).map((x) => ({ ...x, match_reasons: x.match_reasons ?? [], highlights: x.highlights ?? [] })));
    if (s.data) setSwipes(s.data as Swipe[]);
    setLoading(false);
  }, [supabase, room]);

  useEffect(() => {
    load();
    const filter = `room=eq.${room}`;
    const onCand = (p: RealtimePostgresChangesPayload<SwipeCandidate>) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as Partial<SwipeCandidate>).id;
        if (id) setCandidates((l) => l.filter((x) => x.id !== id));
      } else if (p.new.room === room) {
        const row = { ...p.new, match_reasons: p.new.match_reasons ?? [], highlights: p.new.highlights ?? [] };
        setCandidates((l) => (l.some((x) => x.id === row.id) ? l.map((x) => (x.id === row.id ? row : x)) : [row, ...l]));
      }
    };
    const onSwipe = (p: RealtimePostgresChangesPayload<Swipe>) => {
      if (p.eventType === "DELETE") {
        const o = p.old as Partial<Swipe>;
        if (o.candidate_id && o.voter) setSwipes((l) => l.filter((x) => key(x) !== key(o as Swipe)));
      } else if (p.new.room === room) {
        const row = p.new;
        setSwipes((l) => [...l.filter((x) => key(x) !== key(row)), row]);
      }
    };
    const ch = supabase
      .channel(`swipe:${room}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "swipe_candidates", filter }, onCand)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "swipe_candidates" }, onCand)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "swipes", filter }, onSwipe)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "swipes", filter }, onSwipe)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "swipes" }, onSwipe)
      .subscribe();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(ch);
    };
  }, [supabase, room, load]);

  /**
   * Put a matched candidate on the touring list, exactly once.
   * We "claim" the candidate by setting its home_id only if it's still empty,
   * so two phones matching at the same moment can't add it twice.
   */
  const promote = useCallback(
    async (c: SwipeCandidate, votes: Swipe[]) => {
      const homeId = crypto.randomUUID();
      const claim = await supabase.from("swipe_candidates").update({ home_id: homeId }).eq("id", c.id).is("home_id", null).select("id");
      if (!claim.data?.length) return false;
      const { error } = await supabase.from("homes").insert({
        id: homeId,
        room,
        url: c.listing_url,
        source: c.source,
        address: c.address,
        city: c.city,
        area: c.area,
        price: c.price,
        beds: c.beds,
        baths: c.baths,
        sqft: c.sqft,
        photo_url: c.photo_url,
        photo_urls: c.photo_urls ?? [],
        photo_labels: c.photo_labels ?? [],
        highlights: c.highlights ?? [],
        zillow_url: c.zillow_url ?? null,
        realtor_url: c.realtor_url ?? null,
        added_by: person,
      });
      if (error) {
        await supabase.from("swipe_candidates").update({ home_id: null }).eq("id", c.id);
        return false;
      }
      const likers = Array.from(new Set(votes.filter((v) => v.direction !== "left").map((v) => v.voter)));
      const now = new Date().toISOString();
      await supabase
        .from("ratings")
        .upsert(likers.map((voter) => ({ room, home_id: homeId, person: voter, rating: "must", updated_at: now })), { onConflict: "home_id,person" });
      const superLike = votes.some((v) => v.direction === "up");
      await supabase.from("activity").insert({
        room,
        actor: person,
        message: superLike ? `super-liked ${street(c.address)}, so it's on the touring list ⭐` : `matched on ${street(c.address)} 💚 It's on the touring list.`,
        home_id: homeId,
      });
      setCandidates((l) => l.map((x) => (x.id === c.id ? { ...x, home_id: homeId } : x)));
      onPromoted?.();
      return true;
    },
    [supabase, room, person, onPromoted],
  );

  /** Record this person's swipe. Returns true when it made a match. */
  const swipe = useCallback(
    async (candidateId: string, direction: SwipeDirection) => {
      if (person === "Realtor") return false;
      const row: Swipe = { room, candidate_id: candidateId, voter: person, direction, created_at: new Date().toISOString() };
      setSwipes((l) => [...l.filter((x) => key(x) !== key(row)), row]);
      const { error } = await supabase.from("swipes").upsert(row, { onConflict: "candidate_id,voter" });
      if (error) {
        setSwipes((l) => l.filter((x) => key(x) !== key(row)));
        return false;
      }
      const c = candRef.current.find((x) => x.id === candidateId);
      if (!c || c.home_id || direction === "left") return false;
      // Read the other person's latest vote from the database so we don't miss one that just arrived.
      const fresh = await supabase.from("swipes").select("*").eq("candidate_id", candidateId);
      const votes = (fresh.data as Swipe[] | null) ?? swipesRef.current.filter((s) => s.candidate_id === candidateId);
      if (!isMatch(votes)) return false;
      return promote(c, votes);
    },
    [supabase, room, person, promote],
  );

  const undo = useCallback(
    async (candidateId: string) => {
      setSwipes((l) => l.filter((x) => !(x.candidate_id === candidateId && x.voter === person)));
      await supabase.from("swipes").delete().eq("candidate_id", candidateId).eq("voter", person);
    },
    [supabase, person],
  );

  return { candidates, swipes, loading, swipe, undo, reload: load };
}
