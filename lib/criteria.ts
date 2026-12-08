import type { Criteria, Home } from "./types";
import { formatPrice } from "./format";

export interface CheckResult {
  label: string;
  /** true = meets it, false = doesn't, null = unknown (missing info) */
  met: boolean | null;
  /** auto checks come from price/beds/sqft; manual ones are tapped per home */
  auto: boolean;
}

export function checkHome(home: Home, c: Criteria): CheckResult[] {
  const out: CheckResult[] = [];
  if (c.minBeds != null) out.push({ label: `${c.minBeds}+ beds`, met: home.beds == null ? null : home.beds >= c.minBeds, auto: true });
  if (c.maxPrice != null)
    out.push({ label: `Under ${formatPrice(c.maxPrice)}`, met: home.price == null ? null : home.price <= c.maxPrice, auto: true });
  if (c.minSqft != null)
    out.push({ label: `${c.minSqft.toLocaleString("en-US")}+ sqft`, met: home.sqft == null ? null : home.sqft >= c.minSqft, auto: true });
  for (const f of c.features) out.push({ label: f, met: (home.features ?? []).includes(f), auto: false });
  return out;
}

export function scoreHome(home: Home, c: Criteria) {
  const checks = checkHome(home, c);
  return { met: checks.filter((x) => x.met === true).length, total: checks.length, checks };
}
