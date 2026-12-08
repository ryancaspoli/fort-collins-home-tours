export function formatPrice(p: number | null): string {
  if (p == null) return "Price?";
  if (p >= 1_000_000) return `$${(p / 1_000_000).toFixed(p % 1_000_000 === 0 ? 0 : 2).replace(/\.?0+$/, "")}M`;
  if (p >= 1000) return `$${Math.round(p / 1000)}K`;
  return `$${p}`;
}

export function formatFullPrice(p: number | null): string {
  return p == null ? "Price not set" : `$${p.toLocaleString("en-US")}`;
}

export function statsLine(h: { beds: number | null; baths: number | null; sqft: number | null }): string {
  const parts: string[] = [];
  if (h.beds != null) parts.push(`${h.beds} bd`);
  if (h.baths != null) parts.push(`${h.baths} ba`);
  if (h.sqft != null) parts.push(`${h.sqft.toLocaleString("en-US")} sqft`);
  return parts.join(" · ") || "Details not set";
}

/** First line of an address: "123 Main St" */
export const street = (address: string) => address.split(",")[0].trim();
