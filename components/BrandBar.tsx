import { BRAND } from "@/lib/brand";

/** Small logo + family name line that sits above each tab's big title. */
export default function BrandBar() {
  return (
    <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-[#1D4A3A]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" className="h-6 w-6 rounded-[7px]" />
      {BRAND.name}
    </p>
  );
}
