"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, LogOut, Share } from "lucide-react";
import { useRoom } from "@/lib/room-store";
import { PEOPLE } from "@/lib/people";
import { clearSession, saveSession } from "@/lib/session";
import type { Person } from "@/lib/types";
import LiveDot from "@/components/LiveDot";
import CriteriaEditor from "@/components/CriteriaEditor";
import { BRAND } from "@/lib/brand";
import BrandBar from "@/components/BrandBar";

export default function MePage() {
  const router = useRouter();
  const { room, person, homes, ratings } = useRoom();
  const [copied, setCopied] = useState(false);

  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/?room=${encodeURIComponent(room)}` : "";

  async function share() {
    const text = `Join the ${BRAND.name}. Room code: ${room}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: BRAND.name, text, url: inviteUrl });
        return;
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard.writeText(`${text}\n${inviteUrl}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function switchTo(p: Person) {
    saveSession({ room, person: p });
    // Reload so the live connection restarts as the new person.
    window.location.href = "/homes";
  }

  const rated = ratings.filter((r) => r.person === person).length;

  return (
    <main className="px-4 pt-safe">
      <header className="pb-4 pt-6">
        <BrandBar />
          <h1 className="text-[34px] font-bold leading-tight tracking-tight">Me</h1>
        <p className="text-[13px] text-ios-gray">
          Signed in as {person} <LiveDot />
        </p>
      </header>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Room code</p>
        <p className="mt-1 text-[28px] font-bold tracking-[0.2em]">{room}</p>
        <p className="mt-1 text-[13px] text-ios-gray">
          {homes.length} homes · you&apos;ve rated {rated}
        </p>
        <button onClick={share} className="pressable mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-white">
          {copied ? <Check className="h-5 w-5" /> : <Share className="h-5 w-5" />}
          {copied ? "Invite copied" : "Invite Madison or your realtor"}
        </button>
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(inviteUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="mt-1 flex h-11 w-full items-center justify-center gap-2 text-[15px] text-brand"
        >
          <Copy className="h-4 w-4" /> Copy link
        </button>
      </section>

      <h2 className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Must-haves</h2>
      <CriteriaEditor />

      <h2 className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide text-ios-gray">Switch person on this phone</h2>
      <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {PEOPLE.map((p) => (
          <button
            key={p.name}
            onClick={() => p.name !== person && switchTo(p.name)}
            className="flex h-14 w-full items-center gap-3 border-b border-ios-separator px-4 text-left last:border-0 active:bg-gray-50"
          >
            <span className="text-2xl">{p.emoji}</span>
            <span className="flex-1 text-[17px]">{p.name}</span>
            {p.name === person && <Check className="h-5 w-5 text-brand" />}
          </button>
        ))}
      </section>

      <section className="mt-6 rounded-2xl bg-white p-4 text-[14px] text-gray-600 shadow-sm">
        <p className="font-semibold text-gray-900">Add to your Home Screen</p>
        <p className="mt-1">In Safari, tap the Share button, then &ldquo;Add to Home Screen&rdquo;. It opens like a regular app.</p>
      </section>

      <button
        onClick={() => {
          clearSession();
          router.replace("/");
        }}
        className="mt-6 flex h-12 w-full items-center justify-center gap-2 text-[17px] text-ios-red"
      >
        <LogOut className="h-5 w-5" /> Leave this room
      </button>
    </main>
  );
}
