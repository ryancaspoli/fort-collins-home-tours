"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, Plus, UserRound } from "lucide-react";
import AddHomeSheet from "./AddHomeSheet";

export default function TabBar() {
  const path = usePathname();
  const [adding, setAdding] = useState(false);

  const tab = (href: string, label: string, Icon: typeof House, active: boolean) => (
    <Link
      href={href}
      className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
        active ? "text-ios-blue" : "text-ios-gray"
      }`}
    >
      <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 2} />
      {label}
    </Link>
  );

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/85 pb-safe backdrop-blur-xl">
        <div className="mx-auto flex max-w-lg items-center px-2">
          {tab("/homes", "Homes", House, path === "/homes" || path.startsWith("/home/"))}
          {tab("/trip", "Trip", CalendarDays, path === "/trip")}
          <button
            onClick={() => setAdding(true)}
            className="flex h-14 flex-1 flex-col items-center justify-center"
            aria-label="Add a home"
          >
            <span className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-ios-blue text-white shadow-md shadow-blue-500/30">
              <Plus className="h-6 w-6" strokeWidth={2.6} />
            </span>
          </button>
          {tab("/me", "Me", UserRound, path === "/me")}
        </div>
      </nav>
      <AddHomeSheet open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
