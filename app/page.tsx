"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Home as HomeIcon, Loader2, Plus } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { loadSession, normalizeRoom, saveSession } from "@/lib/session";
import { PEOPLE } from "@/lib/people";
import type { Person } from "@/lib/types";
import SetupNeeded from "@/components/SetupNeeded";
import { BRAND } from "@/lib/brand";

type Step = "code" | "create" | "who";

export default function JoinPage() {
  const router = useRouter();
  const supabase = getSupabase();
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>("code");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get("room");
    const existing = loadSession();
    if (existing && (!fromLink || normalizeRoom(fromLink) === existing.room)) {
      router.replace("/homes");
      return;
    }
    if (fromLink) setCode(normalizeRoom(fromLink));
    setReady(true);
  }, [router]);

  if (!supabase) return <SetupNeeded />;
  if (!ready) return null;

  const room = normalizeRoom(code);

  async function checkCode(e?: React.FormEvent) {
    e?.preventDefault();
    if (!supabase || room.length < 4) {
      setError("Room codes are at least 4 letters or numbers.");
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.from("rooms").select("code").eq("code", room).maybeSingle();
    setBusy(false);
    if (error) return setError(error.message);
    setStep(data ? "who" : "create");
  }

  async function createRoom() {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.from("rooms").insert({ code: room });
    setBusy(false);
    if (error && !error.message.includes("duplicate")) return setError(error.message);
    setStep("who");
  }

  function pick(person: Person) {
    saveSession({ room, person });
    router.replace("/homes");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-safe pb-safe">
      <div className="flex flex-1 flex-col justify-center py-10">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-[22px] bg-ios-blue shadow-lg shadow-blue-500/30">
            <HomeIcon className="h-10 w-10 text-white" strokeWidth={2.2} />
          </div>
          <p className="text-[15px] font-semibold uppercase tracking-[0.2em] text-ios-blue">The {BRAND.family}s</p>
          <h1 className="mt-1 text-3xl font-bold leading-tight tracking-tight">{BRAND.name}</h1>
          <p className="mt-2 text-[15px] text-ios-gray">{BRAND.tagline}</p>
        </div>

        {step === "code" && (
          <form onSubmit={checkCode} className="space-y-3">
            <label className="block px-1 text-[13px] font-medium uppercase tracking-wide text-ios-gray">Room code</label>
            <input
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. FOCO2027"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="h-14 w-full rounded-2xl bg-white px-4 text-center text-xl font-semibold tracking-[0.2em] shadow-sm outline-none ring-ios-blue focus:ring-2"
            />
            <button
              disabled={busy || room.length < 4}
              className="pressable flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ios-blue text-[17px] font-semibold text-white disabled:opacity-40"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Continue <ArrowRight className="h-5 w-5" /></>}
            </button>
            <p className="px-2 text-center text-[13px] text-ios-gray">
              Everyone on the trip uses the same code. Pick one that&apos;s hard to guess.
            </p>
          </form>
        )}

        {step === "create" && (
          <div className="space-y-3 text-center">
            <p className="text-[17px]">
              No trip uses <span className="font-semibold tracking-widest">{room}</span> yet.
            </p>
            <button
              onClick={createRoom}
              disabled={busy}
              className="pressable flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ios-blue text-[17px] font-semibold text-white"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Plus className="h-5 w-5" /> Start a new trip</>}
            </button>
            <button onClick={() => setStep("code")} className="h-12 w-full text-[17px] text-ios-blue">
              Use a different code
            </button>
          </div>
        )}

        {step === "who" && (
          <div className="space-y-3">
            <p className="px-1 text-center text-[17px] font-semibold">Who&apos;s this?</p>
            <p className="-mt-2 mb-2 text-center text-[13px] text-ios-gray">This phone will remember you.</p>
            {PEOPLE.map((p) => (
              <button
                key={p.name}
                onClick={() => pick(p.name)}
                className="pressable flex h-16 w-full items-center gap-4 rounded-2xl bg-white px-5 text-left shadow-sm"
              >
                <span className="text-3xl">{p.emoji}</span>
                <span className="flex-1">
                  <span className="block text-[17px] font-semibold">{p.name}</span>
                  <span className="block text-[13px] text-ios-gray">{p.role === "buyer" ? "Rate homes and leave notes" : "Set showings and times"}</span>
                </span>
                <ArrowRight className="h-5 w-5 text-ios-gray" />
              </button>
            ))}
          </div>
        )}

        {error && <p className="mt-4 text-center text-[15px] text-ios-red">{error}</p>}
      </div>
    </main>
  );
}
