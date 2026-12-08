"use client";

import { useRoom } from "@/lib/room-store";

export default function LiveDot() {
  const { live } = useRoom();
  return (
    <span className="ml-1 inline-flex items-center gap-1 align-middle" title={live ? "Live: changes sync instantly" : "Reconnecting…"}>
      <span className={`h-2 w-2 rounded-full ${live ? "bg-ios-green" : "bg-gray-300"}`} />
      <span className="text-[11px]">{live ? "Live" : "Offline"}</span>
    </span>
  );
}
