export const appleMapsUrl = (address: string) =>
  `https://maps.apple.com/?daddr=${encodeURIComponent(address)}&dirflg=d`;

export const googleMapsUrl = (address: string) =>
  `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(address)}`;

/**
 * Driving route from your current location through every stop, in order.
 * Google Maps allows up to 9 stops in between, so very long days are trimmed.
 */
export function googleRouteUrl(addresses: string[]): string | null {
  if (addresses.length === 0) return null;
  const stops = addresses.slice(0, 10);
  const destination = stops[stops.length - 1];
  const waypoints = stops.slice(0, -1);
  let url = `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination)}`;
  if (waypoints.length) url += `&waypoints=${encodeURIComponent(waypoints.join("|"))}`;
  return url;
}

/** The home's Zillow page, or a Zillow search for its address when we don't have the page. */
export function zillowUrl(h: { zillow_url?: string | null; address: string }): string {
  if (h.zillow_url) return h.zillow_url;
  const slug = h.address.replace(/[#,]/g, "").trim().replace(/\s+/g, "-");
  return `https://www.zillow.com/homes/${encodeURIComponent(slug)}_rb/`;
}

/** The home's Realtor.com page, or a search that finds it by address when we don't have the page. */
export function realtorUrl(h: { realtor_url?: string | null; address: string }): string {
  if (h.realtor_url) return h.realtor_url;
  return `https://www.google.com/search?q=${encodeURIComponent(`site:realtor.com "${h.address}"`)}&btnI=1`;
}
