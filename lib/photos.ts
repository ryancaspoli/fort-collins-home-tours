// Every listing photo for a home or swipe candidate, main photo first, no repeats.
export function listingPhotos(x: { photo_url: string | null; photo_urls?: string[] | null }): string[] {
  const all = [x.photo_url, ...(x.photo_urls ?? [])].filter((u): u is string => !!u);
  return Array.from(new Set(all));
}
