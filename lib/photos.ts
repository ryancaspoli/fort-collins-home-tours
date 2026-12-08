export interface LabeledPhoto {
  url: string;
  label: string | null;
}

type HasPhotos = { photo_url: string | null; photo_urls?: string[] | null; photo_labels?: string[] | null };

// Every listing photo for a home or swipe candidate, main photo first, no repeats,
// each with its room label ("Kitchen", "Backyard"...) when the search provided one.
export function labeledPhotos(x: HasPhotos): LabeledPhoto[] {
  const urls = x.photo_urls ?? [];
  const labels = x.photo_labels ?? [];
  const out: LabeledPhoto[] = urls.map((url, i) => ({ url, label: labels[i]?.trim() || null }));
  if (x.photo_url && !urls.includes(x.photo_url)) out.unshift({ url: x.photo_url, label: null });
  const seen = new Set<string>();
  return out.filter((p) => p.url && !seen.has(p.url) && seen.add(p.url));
}

export function listingPhotos(x: HasPhotos): string[] {
  return labeledPhotos(x).map((p) => p.url);
}

export interface RoomJump {
  label: string;
  index: number;
}

// One jump button per room, in the order the rooms first appear.
export function roomJumps(photos: LabeledPhoto[]): RoomJump[] {
  const out: RoomJump[] = [];
  photos.forEach((p, index) => {
    if (p.label && !out.some((r) => r.label === p.label)) out.push({ label: p.label, index });
  });
  return out;
}

// Which room button to highlight for the photo being shown.
export function activeRoom(photos: LabeledPhoto[], index: number): string | null {
  for (let i = index; i >= 0; i--) if (photos[i]?.label) return photos[i].label;
  return null;
}
