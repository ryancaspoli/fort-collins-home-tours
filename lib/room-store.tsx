"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { RealtimePostgresChangesPayload, SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";
import { street } from "./format";
import { dayLabel, formatTime } from "./trip";
import { ratingInfo, statusInfo } from "./ui";
import {
  DEFAULT_CRITERIA,
  type Activity,
  type Criteria,
  type Home,
  type HomeInput,
  type Note,
  type NoteKind,
  type Person,
  type Photo,
  type Rating,
  type RatingRow,
  type ScoreKey,
  type Scorecard,
} from "./types";

interface RoomState {
  room: string;
  person: Person;
  homes: Home[];
  ratings: RatingRow[];
  notes: Note[];
  scorecards: Scorecard[];
  photos: Photo[];
  activity: Activity[];
  criteria: Criteria;
  loading: boolean;
  live: boolean;
  error: string | null;
  ratingOf: (homeId: string, person: Person) => Rating | null;
  notesFor: (homeId: string) => Note[];
  scorecardOf: (homeId: string, person: Person) => Scorecard | null;
  photosFor: (homeId: string) => Photo[];
  photoUrl: (path: string) => string;
  addHome: (input: HomeInput) => Promise<Home | null>;
  updateHome: (id: string, patch: Partial<Home>, quiet?: boolean) => Promise<void>;
  deleteHome: (id: string) => Promise<void>;
  setRating: (homeId: string, rating: Rating | null) => Promise<void>;
  addNote: (homeId: string, body: string, kind: NoteKind, isPrivate: boolean) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  setScore: (homeId: string, key: ScoreKey, value: number) => Promise<void>;
  uploadPhoto: (homeId: string, file: File) => Promise<void>;
  deletePhoto: (photo: Photo) => Promise<void>;
  setCriteria: (c: Criteria) => Promise<void>;
  geocodeMissing: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Homes picked for side-by-side compare; null when not picking */
  compareIds: string[] | null;
  setCompareIds: (ids: string[] | null) => void;
  toggleCompare: (id: string) => void;
}

const Ctx = createContext<RoomState | null>(null);

export function useRoom() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRoom must be used inside RoomProvider");
  return v;
}

const pairKey = (homeId: string, person: string) => `${homeId}:${person}`;

function upsertById<T extends { id: string }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row];
  const next = list.slice();
  next[i] = { ...next[i], ...row };
  return next;
}

/** Shrink a phone photo to ~1600px JPEG so uploads are fast on cellular. */
async function compressImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.8));
  } catch {
    return file;
  }
}

async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(`/api/geocode?address=${encodeURIComponent(address)}`);
    if (!res.ok) return null;
    const j = (await res.json()) as { lat?: number; lng?: number };
    return j.lat != null && j.lng != null ? { lat: j.lat, lng: j.lng } : null;
  } catch {
    return null;
  }
}

export function RoomProvider({ room, person, children }: { room: string; person: Person; children: ReactNode }) {
  const supabase = getSupabase() as SupabaseClient;
  const [homes, setHomes] = useState<Home[]>([]);
  const [ratings, setRatings] = useState<RatingRow[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [scorecards, setScorecards] = useState<Scorecard[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [criteria, setCriteriaState] = useState<Criteria>(DEFAULT_CRITERIA);
  const [loading, setLoading] = useState(true);
  const [compareIds, setCompareIds] = useState<string[] | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const homesRef = useRef<Home[]>([]);
  homesRef.current = homes;
  const scorecardsRef = useRef<Scorecard[]>([]);
  scorecardsRef.current = scorecards;
  const geocoding = useRef(false);

  const fail = useCallback((message: string) => {
    setError(message);
    setTimeout(() => setError(null), 4000);
  }, []);

  const refresh = useCallback(async () => {
    const [h, r, n, s, p, a, rm] = await Promise.all([
      supabase.from("homes").select("*").eq("room", room).order("created_at", { ascending: false }),
      supabase.from("ratings").select("*").eq("room", room),
      supabase.from("notes").select("*").eq("room", room).order("created_at", { ascending: true }),
      supabase.from("scorecards").select("*").eq("room", room),
      supabase.from("photos").select("*").eq("room", room).order("created_at", { ascending: true }),
      supabase.from("activity").select("*").eq("room", room).order("created_at", { ascending: false }).limit(150),
      supabase.from("rooms").select("criteria").eq("code", room).maybeSingle(),
    ]);
    const err = h.error ?? r.error ?? n.error;
    setError(err ? err.message : null);
    if (h.data) setHomes((h.data as Home[]).map((x) => ({ ...x, features: x.features ?? [] })));
    if (r.data) setRatings(r.data as RatingRow[]);
    if (n.data) setNotes(n.data as Note[]);
    // The newer tables may not exist yet if the database script wasn't re-run; ignore those errors.
    if (s.data) setScorecards(s.data as Scorecard[]);
    if (p.data) setPhotos(p.data as Photo[]);
    if (a.data) setActivity(a.data as Activity[]);
    const c = (rm.data as { criteria?: Criteria } | null)?.criteria;
    if (c) setCriteriaState({ ...DEFAULT_CRITERIA, ...c });
    setLoading(false);
  }, [supabase, room]);

  useEffect(() => {
    refresh();
    const filter = `room=eq.${room}`;

    const byId =
      <T extends { id: string; room: string }>(set: React.Dispatch<React.SetStateAction<T[]>>) =>
      (p: RealtimePostgresChangesPayload<T>) => {
        if (p.eventType === "DELETE") {
          const id = (p.old as Partial<T>).id;
          if (id) set((l) => l.filter((x) => x.id !== id));
        } else if (p.new.room === room) set((l) => upsertById(l, p.new));
      };
    const byPair =
      <T extends { home_id: string; person: string; room: string }>(set: React.Dispatch<React.SetStateAction<T[]>>) =>
      (p: RealtimePostgresChangesPayload<T>) => {
        if (p.eventType === "DELETE") {
          const o = p.old as Partial<T>;
          if (o.home_id && o.person) set((l) => l.filter((x) => pairKey(x.home_id, x.person) !== pairKey(o.home_id!, o.person!)));
        } else if (p.new.room === room) {
          const row = p.new;
          set((l) => [...l.filter((x) => pairKey(x.home_id, x.person) !== pairKey(row.home_id, row.person)), row]);
        }
      };

    const onHome = (p: RealtimePostgresChangesPayload<Home>) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as Partial<Home>).id;
        if (!id) return;
        setHomes((l) => l.filter((x) => x.id !== id));
        setRatings((l) => l.filter((x) => x.home_id !== id));
        setNotes((l) => l.filter((x) => x.home_id !== id));
      } else if (p.new.room === room) {
        setHomes((l) => upsertById(l, { ...p.new, features: p.new.features ?? [] }));
      }
    };
    const onActivity = (p: RealtimePostgresChangesPayload<Activity>) => {
      if (p.eventType === "INSERT" && p.new.room === room)
        setActivity((l) => (l.some((x) => x.id === p.new.id) ? l : [p.new, ...l].slice(0, 150)));
    };

    let channel = supabase.channel(`room:${room}`);
    const tables: [string, (p: RealtimePostgresChangesPayload<never>) => void][] = [
      ["homes", onHome as never],
      ["ratings", byPair(setRatings) as never],
      ["notes", byId(setNotes) as never],
      ["scorecards", byPair(setScorecards) as never],
      ["photos", byId(setPhotos) as never],
    ];
    for (const [table, handler] of tables) {
      channel = channel
        .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, handler)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table, filter }, handler)
        // Deletes can't be filtered by room; handlers ignore rows we don't have.
        .on("postgres_changes", { event: "DELETE", schema: "public", table }, handler);
    }
    channel = channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity", filter }, onActivity as never)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${room}` }, (p: RealtimePostgresChangesPayload<{ criteria: Criteria }>) => {
        if (p.eventType === "UPDATE" && p.new.criteria) setCriteriaState({ ...DEFAULT_CRITERIA, ...p.new.criteria });
      });
    channel.subscribe((status) => setLive(status === "SUBSCRIBED"));

    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      supabase.removeChannel(channel);
    };
  }, [supabase, room, refresh]);

  /** Record something in the shared activity feed. Never blocks the action itself. */
  const log = useCallback(
    async (message: string, homeId: string | null) => {
      const { data } = await supabase.from("activity").insert({ room, actor: person, message, home_id: homeId }).select().single();
      if (data) setActivity((l) => (l.some((x) => x.id === (data as Activity).id) ? l : [data as Activity, ...l]));
    },
    [supabase, room, person],
  );

  const homeName = (id: string) => {
    const h = homesRef.current.find((x) => x.id === id);
    return h ? street(h.address) : "a home";
  };

  const updateHome = useCallback(
    async (id: string, patch: Partial<Home>, quiet = false) => {
      const before = homesRef.current.find((h) => h.id === id);
      setHomes((l) => l.map((h) => (h.id === id ? { ...h, ...patch } : h)));
      const { error } = await supabase.from("homes").update(patch).eq("id", id);
      if (error) {
        fail(error.message);
        refresh();
        return;
      }
      if (quiet || !before) return;
      const name = street(before.address);
      if (patch.showing_status && patch.showing_status !== before.showing_status) {
        const label = statusInfo(patch.showing_status).label.toLowerCase();
        log(`marked ${name} ${label}`, id);
      } else if (patch.showing_time && patch.showing_time !== before.showing_time) {
        log(`confirmed ${name} for ${formatTime(patch.showing_time)}`, id);
      } else if ("tour_day" in patch && patch.tour_day !== before.tour_day) {
        log(patch.tour_day ? `moved ${name} to ${dayLabel(patch.tour_day)}` : `took ${name} off the schedule`, id);
      } else if (patch.visited_at && !before.visited_at) {
        log(`finished the showing at ${name}`, id);
      }
    },
    [supabase, fail, refresh, log],
  );

  const addHome = useCallback(
    async (input: HomeInput) => {
      const { data, error } = await supabase
        .from("homes")
        .insert({ ...input, room, added_by: person })
        .select()
        .single();
      if (error) {
        fail(error.message);
        return null;
      }
      const home = { ...(data as Home), features: (data as Home).features ?? [] };
      setHomes((l) => upsertById(l, home));
      log(`added ${street(home.address)}`, home.id);
      geocode(home.address).then((pt) => pt && updateHome(home.id, pt, true));
      return home;
    },
    [supabase, room, person, fail, log, updateHome],
  );

  const deleteHome = useCallback(
    async (id: string) => {
      const name = homeName(id);
      setHomes((l) => l.filter((h) => h.id !== id));
      const { error } = await supabase.from("homes").delete().eq("id", id);
      if (error) {
        fail(error.message);
        refresh();
      } else log(`removed ${name}`, null);
    },
    [supabase, fail, refresh, log],
  );

  const setRating = useCallback(
    async (homeId: string, rating: Rating | null) => {
      const key = pairKey(homeId, person);
      if (rating === null) {
        setRatings((l) => l.filter((x) => pairKey(x.home_id, x.person) !== key));
        const { error } = await supabase.from("ratings").delete().eq("home_id", homeId).eq("person", person);
        if (error) fail(error.message);
        return;
      }
      const row: RatingRow = { room, home_id: homeId, person, rating, updated_at: new Date().toISOString() };
      setRatings((l) => [...l.filter((x) => pairKey(x.home_id, x.person) !== key), row]);
      const { error } = await supabase.from("ratings").upsert(row, { onConflict: "home_id,person" });
      if (error) {
        fail(error.message);
        refresh();
      } else log(`rated ${homeName(homeId)} ${ratingInfo(rating).label} ${ratingInfo(rating).emoji}`, homeId);
    },
    [supabase, room, person, fail, refresh, log],
  );

  const addNote = useCallback(
    async (homeId: string, body: string, kind: NoteKind, isPrivate: boolean) => {
      if (!body.trim()) return;
      const { data, error } = await supabase
        .from("notes")
        .insert({ room, home_id: homeId, author: person, body: body.trim(), kind, is_private: isPrivate })
        .select()
        .single();
      if (error) return fail(error.message);
      setNotes((l) => upsertById(l, data as Note));
      if (!isPrivate) {
        const what = kind === "highlight" ? "a highlight" : kind === "dealbreaker" ? "a dealbreaker" : "a note";
        log(`added ${what} on ${homeName(homeId)}`, homeId);
      }
    },
    [supabase, room, person, fail, log],
  );

  const deleteNote = useCallback(
    async (id: string) => {
      setNotes((l) => l.filter((n) => n.id !== id));
      const { error } = await supabase.from("notes").delete().eq("id", id);
      if (error) fail(error.message);
    },
    [supabase, fail],
  );

  const setScore = useCallback(
    async (homeId: string, key: ScoreKey, value: number) => {
      const k = pairKey(homeId, person);
      const cur = scorecardsRef.current.find((x) => pairKey(x.home_id, x.person) === k);
      const row: Scorecard = {
        room,
        home_id: homeId,
        person,
        kitchen: cur?.kitchen ?? null,
        yard: cur?.yard ?? null,
        garage: cur?.garage ?? null,
        layout: cur?.layout ?? null,
        [key]: value,
        updated_at: new Date().toISOString(),
      };
      setScorecards((l) => [...l.filter((x) => pairKey(x.home_id, x.person) !== k), row]);
      const { error } = await supabase.from("scorecards").upsert(row, { onConflict: "home_id,person" });
      if (error) fail(error.message);
    },
    [supabase, room, person, fail],
  );

  const photoUrl = useCallback((path: string) => supabase.storage.from("photos").getPublicUrl(path).data.publicUrl, [supabase]);

  const uploadPhoto = useCallback(
    async (homeId: string, file: File) => {
      const blob = await compressImage(file);
      const path = `${room}/${homeId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const up = await supabase.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) return fail(up.error.message);
      const { data, error } = await supabase.from("photos").insert({ room, home_id: homeId, author: person, path }).select().single();
      if (error) return fail(error.message);
      setPhotos((l) => upsertById(l, data as Photo));
      log(`added a photo of ${homeName(homeId)}`, homeId);
    },
    [supabase, room, person, fail, log],
  );

  const deletePhoto = useCallback(
    async (photo: Photo) => {
      setPhotos((l) => l.filter((p) => p.id !== photo.id));
      await supabase.from("photos").delete().eq("id", photo.id);
      await supabase.storage.from("photos").remove([photo.path]);
    },
    [supabase],
  );

  const setCriteria = useCallback(
    async (c: Criteria) => {
      setCriteriaState(c);
      const { error } = await supabase.from("rooms").update({ criteria: c }).eq("code", room);
      if (error) fail(error.message);
      else log("updated the must-have list", null);
    },
    [supabase, room, fail, log],
  );

  /** Look up map pins for homes added before the map existed. One at a time to be polite to the free geocoder. */
  const geocodeMissing = useCallback(async () => {
    if (geocoding.current) return;
    geocoding.current = true;
    for (const h of homesRef.current.filter((x) => x.lat == null)) {
      const pt = await geocode(h.address);
      if (pt) await updateHome(h.id, pt, true);
    }
    geocoding.current = false;
  }, [updateHome]);

  const value = useMemo<RoomState>(() => {
    const ratingMap = new Map(ratings.map((r) => [pairKey(r.home_id, r.person), r.rating]));
    const scoreMap = new Map(scorecards.map((s) => [pairKey(s.home_id, s.person), s]));
    return {
      room,
      person,
      homes,
      ratings,
      notes,
      scorecards,
      photos,
      activity,
      criteria,
      loading,
      live,
      error,
      ratingOf: (homeId, p) => ratingMap.get(pairKey(homeId, p)) ?? null,
      // Private notes are only shown to the person who wrote them.
      notesFor: (homeId) => notes.filter((n) => n.home_id === homeId && (!n.is_private || n.author === person)),
      scorecardOf: (homeId, p) => scoreMap.get(pairKey(homeId, p)) ?? null,
      photosFor: (homeId) => photos.filter((p) => p.home_id === homeId),
      photoUrl,
      addHome,
      updateHome,
      deleteHome,
      setRating,
      addNote,
      deleteNote,
      setScore,
      uploadPhoto,
      deletePhoto,
      setCriteria,
      geocodeMissing,
      refresh,
      compareIds,
      setCompareIds,
      toggleCompare: (id) =>
        setCompareIds((cur) => {
          const list = cur ?? [];
          return list.includes(id) ? list.filter((x) => x !== id) : list.length >= 3 ? list : [...list, id];
        }),
    };
  }, [
    room, person, homes, ratings, notes, scorecards, photos, activity, criteria, loading, live, error,
    photoUrl, addHome, updateHome, deleteHome, setRating, addNote, deleteNote, setScore, uploadPhoto, deletePhoto, setCriteria, geocodeMissing, refresh,
    compareIds,
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
