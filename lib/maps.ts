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
