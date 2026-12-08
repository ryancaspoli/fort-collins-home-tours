"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RoomProvider, useRoom } from "@/lib/room-store";
import { loadSession, type Session } from "@/lib/session";
import { getSupabase } from "@/lib/supabase";
import SetupNeeded from "@/components/SetupNeeded";
import TabBar from "@/components/TabBar";

function ErrorToast() {
  const { error } = useRoom();
  if (!error) return null;
  return (
    <div className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+12px)] z-[60] mx-auto max-w-md animate-fade-in rounded-2xl bg-gray-900/90 px-4 py-3 text-[14px] text-white shadow-lg backdrop-blur">
      {error}
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const s = loadSession();
    if (!s) router.replace("/");
    else setSession(s);
  }, [router]);

  if (!getSupabase()) return <SetupNeeded />;
  if (!session) return null;

  return (
    <RoomProvider room={session.room} person={session.person}>
      <ErrorToast />
      <div className="mx-auto min-h-dvh max-w-lg pb-[calc(env(safe-area-inset-bottom)+88px)]">{children}</div>
      <TabBar />
    </RoomProvider>
  );
}
