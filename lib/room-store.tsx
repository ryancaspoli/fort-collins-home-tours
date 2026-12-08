"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";
import type { Home, HomeInput, Note, NoteKind, Person, Rating, RatingRow } from "./types";

interface RoomState {
  room: string;
  person: Person;
  homes: Home[];
  ratings: RatingRow[];
  notes: Note[];
  loading: boolean;
  live: boolean;
  error: string | null;
  ratingOf: (homeId: string, person: Person) => Rating | null;
  notesFor: (homeId: string) => Note[];
  addHome: (input: HomeInput) => Promise<Home | null>;
  updateHome: (id: string, patch: Partial<Home>) => Promise<void>;
  deleteHome: (id: string) => Promise<void>;
  setRating: (homeId: string, rating: Rating | null) => Promise<void>;
  addNote: (homeId: string, body: string, kind: NoteKind, isPrivate: boolean) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<RoomState | null>(null);

export function useRoom() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRoom must be used inside RoomProvider");
  return v;
}

const ratingKey = (homeId: string, person: string) => `${homeId}:${person}`;

function upsertById<T extends { id: string }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row];
  const next = list.slice();
  next[i] = { ...next[i], ...row };
  return next;
}

export function RoomProvider({ room, person, children }: { room: string; person: Person; children: ReactNode }) {
  const supabase = getSupabase();
  const [homes, setHomes] = useState<Home[]>([]);
  const [ratings, setRatings] = useState<RatingRow[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roomRef = useRef(room);
  roomRef.current = room;

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const [h, r, n] = await Promise.all([
      supabase.from("homes").select("*").eq("room", room).order("created_at", { ascending: false }),
      supabase.from("ratings").select("*").eq("room", room),
      supabase.from("notes").select("*").eq("room", room).order("created_at", { ascending: true }),
    ]);
    const err = h.error ?? r.error ?? n.error;
    if (err) setError(err.message);
    else setError(null);
    if (h.data) setHomes(h.data as Home[]);
    if (r.data) setRatings(r.data as RatingRow[]);
    if (n.data) setNotes(n.data as Note[]);
    setLoading(false);
  }, [supabase, room]);

  // Initial load + live updates
  useEffect(() => {
    if (!supabase) return;
    refresh();

    const onHome = (p: RealtimePostgresChangesPayload<Home>) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as Partial<Home>).id;
        if (id) {
          setHomes((l) => l.filter((x) => x.id !== id));
          setRatings((l) => l.filter((x) => x.home_id !== id));
          setNotes((l) => l.filter((x) => x.home_id !== id));
        }
      } else if (p.new.room === roomRef.current) {
        setHomes((l) => upsertById(l, p.new));
      }
    };
    const onRating = (p: RealtimePostgresChangesPayload<RatingRow>) => {
      if (p.eventType === "DELETE") {
        const o = p.old as Partial<RatingRow>;
        if (o.home_id && o.person) setRatings((l) => l.filter((x) => ratingKey(x.home_id, x.person) !== ratingKey(o.home_id!, o.person!)));
      } else if (p.new.room === roomRef.current) {
        const row = p.new;
        setRatings((l) => [...l.filter((x) => ratingKey(x.home_id, x.person) !== ratingKey(row.home_id, row.person)), row]);
      }
    };
    const onNote = (p: RealtimePostgresChangesPayload<Note>) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as Partial<Note>).id;
        if (id) setNotes((l) => l.filter((x) => x.id !== id));
      } else if (p.new.room === roomRef.current) {
        setNotes((l) => upsertById(l, p.new));
      }
    };

    const filter = `room=eq.${room}`;
    const channel = supabase
      .channel(`room:${room}`)
      .on<Home>("postgres_changes", { event: "INSERT", schema: "public", table: "homes", filter }, onHome)
      .on<Home>("postgres_changes", { event: "UPDATE", schema: "public", table: "homes", filter }, onHome)
      .on<Home>("postgres_changes", { event: "DELETE", schema: "public", table: "homes" }, onHome)
      .on<RatingRow>("postgres_changes", { event: "INSERT", schema: "public", table: "ratings", filter }, onRating)
      .on<RatingRow>("postgres_changes", { event: "UPDATE", schema: "public", table: "ratings", filter }, onRating)
      .on<RatingRow>("postgres_changes", { event: "DELETE", schema: "public", table: "ratings" }, onRating)
      .on<Note>("postgres_changes", { event: "INSERT", schema: "public", table: "notes", filter }, onNote)
      .on<Note>("postgres_changes", { event: "UPDATE", schema: "public", table: "notes", filter }, onNote)
      .on<Note>("postgres_changes", { event: "DELETE", schema: "public", table: "notes" }, onNote)
      .subscribe((status) => setLive(status === "SUBSCRIBED"));

    // Phones drop the live connection when the screen locks; catch up when the app comes back.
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

  const fail = (message: string) => {
    setError(message);
    setTimeout(() => setError(null), 4000);
  };

  const addHome = useCallback(
    async (input: HomeInput) => {
      if (!supabase) return null;
      const { data, error } = await supabase
        .from("homes")
        .insert({ ...input, room, added_by: person })
        .select()
        .single();
      if (error) {
        fail(error.message);
        return null;
      }
      setHomes((l) => upsertById(l, data as Home));
      return data as Home;
    },
    [supabase, room, person],
  );

  const updateHome = useCallback(
    async (id: string, patch: Partial<Home>) => {
      if (!supabase) return;
      setHomes((l) => l.map((h) => (h.id === id ? { ...h, ...patch } : h)));
      const { error } = await supabase.from("homes").update(patch).eq("id", id);
      if (error) {
        fail(error.message);
        refresh();
      }
    },
    [supabase, refresh],
  );

  const deleteHome = useCallback(
    async (id: string) => {
      if (!supabase) return;
      setHomes((l) => l.filter((h) => h.id !== id));
      const { error } = await supabase.from("homes").delete().eq("id", id);
      if (error) {
        fail(error.message);
        refresh();
      }
    },
    [supabase, refresh],
  );

  const setRating = useCallback(
    async (homeId: string, rating: Rating | null) => {
      if (!supabase) return;
      const key = ratingKey(homeId, person);
      if (rating === null) {
        setRatings((l) => l.filter((x) => ratingKey(x.home_id, x.person) !== key));
        const { error } = await supabase.from("ratings").delete().eq("home_id", homeId).eq("person", person);
        if (error) fail(error.message);
        return;
      }
      const row: RatingRow = { room, home_id: homeId, person, rating, updated_at: new Date().toISOString() };
      setRatings((l) => [...l.filter((x) => ratingKey(x.home_id, x.person) !== key), row]);
      const { error } = await supabase.from("ratings").upsert(row, { onConflict: "home_id,person" });
      if (error) {
        fail(error.message);
        refresh();
      }
    },
    [supabase, room, person, refresh],
  );

  const addNote = useCallback(
    async (homeId: string, body: string, kind: NoteKind, isPrivate: boolean) => {
      if (!supabase || !body.trim()) return;
      const { data, error } = await supabase
        .from("notes")
        .insert({ room, home_id: homeId, author: person, body: body.trim(), kind, is_private: isPrivate })
        .select()
        .single();
      if (error) return fail(error.message);
      setNotes((l) => upsertById(l, data as Note));
    },
    [supabase, room, person],
  );

  const deleteNote = useCallback(
    async (id: string) => {
      if (!supabase) return;
      setNotes((l) => l.filter((n) => n.id !== id));
      const { error } = await supabase.from("notes").delete().eq("id", id);
      if (error) fail(error.message);
    },
    [supabase],
  );

  const value = useMemo<RoomState>(() => {
    const ratingMap = new Map(ratings.map((r) => [ratingKey(r.home_id, r.person), r.rating]));
    return {
      room,
      person,
      homes,
      ratings,
      notes,
      loading,
      live,
      error,
      ratingOf: (homeId, p) => ratingMap.get(ratingKey(homeId, p)) ?? null,
      // Private notes are only shown to the person who wrote them.
      notesFor: (homeId) => notes.filter((n) => n.home_id === homeId && (!n.is_private || n.author === person)),
      addHome,
      updateHome,
      deleteHome,
      setRating,
      addNote,
      deleteNote,
      refresh,
    };
  }, [room, person, homes, ratings, notes, loading, live, error, addHome, updateHome, deleteHome, setRating, addNote, deleteNote, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
