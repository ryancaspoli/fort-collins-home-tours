import { House } from "lucide-react";
import { BRAND } from "@/lib/brand";

/** Small family name line that sits above each tab's big title. */
export default function BrandBar() {
  return (
    <p className="flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-wide text-ios-blue">
      <House className="h-3.5 w-3.5" strokeWidth={2.6} />
      {BRAND.name}
    </p>
  );
}
