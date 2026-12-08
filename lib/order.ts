import type { Area, Home } from "./types";

const AREA_ORDER: Area[] = ["Fort Collins", "Windsor", "Other"];

const byTime = (a: Home, b: Home) =>
  (a.showing_time ?? "99:99").localeCompare(b.showing_time ?? "99:99") || (a.price ?? 0) - (b.price ?? 0);

/**
 * The order to visit a day's homes in.
 * If someone tapped "Best order", that saved order wins.
 * Otherwise homes are grouped by area and sorted by showing time.
 */
export function orderDay(homes: Home[]): Home[] {
  if (homes.some((h) => h.tour_order != null)) {
    return homes.slice().sort((a, b) => (a.tour_order ?? 999) - (b.tour_order ?? 999) || byTime(a, b));
  }
  const groups = AREA_ORDER.map((area) => homes.filter((h) => h.area === area).sort(byTime)).filter((g) => g.length);
  groups.sort((a, b) => (a[0].showing_time ?? "99:99").localeCompare(b[0].showing_time ?? "99:99") || AREA_ORDER.indexOf(a[0].area) - AREA_ORDER.indexOf(b[0].area));
  return groups.flat();
}

/** Split an ordered list into runs of the same area, for section headers. */
export function areaRuns(ordered: Home[]): { area: Area; homes: Home[] }[] {
  const runs: { area: Area; homes: Home[] }[] = [];
  for (const h of ordered) {
    const last = runs[runs.length - 1];
    if (last && last.area === h.area) last.homes.push(h);
    else runs.push({ area: h.area, homes: [h] });
  }
  return runs;
}
