export type Person = "Ryan" | "Madison" | "Realtor";
export type Rating = "must" | "maybe" | "pass";
export type ShowingStatus = "none" | "requested" | "confirmed" | "unavailable";
export type Area = "Fort Collins" | "Windsor" | "Other";
export type NoteKind = "note" | "highlight" | "dealbreaker";

export interface Home {
  id: string;
  room: string;
  url: string | null;
  source: string | null;
  address: string;
  city: string | null;
  area: Area;
  neighborhood: string | null;
  price: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  photo_url: string | null;
  photo_urls: string[];
  photo_labels: string[];
  highlights: string[];
  zillow_url: string | null;
  realtor_url: string | null;
  added_by: string | null;
  created_at: string;
  showing_status: ShowingStatus;
  showing_time: string | null;
  tour_day: string | null;
  lat: number | null;
  lng: number | null;
  tour_order: number | null;
  visited_at: string | null;
  features: string[];
}

export type HomeInput = Pick<
  Home,
  "url" | "source" | "address" | "city" | "area" | "neighborhood" | "price" | "beds" | "baths" | "sqft" | "photo_url"
>;

export interface RatingRow {
  room: string;
  home_id: string;
  person: Person;
  rating: Rating;
  updated_at: string;
}

export interface Note {
  id: string;
  room: string;
  home_id: string;
  author: Person;
  body: string;
  kind: NoteKind;
  is_private: boolean;
  created_at: string;
}

/** What the link auto-fill endpoint returns. Every field is optional. */
export interface ListingPreview {
  url: string;
  source: string | null;
  address: string | null;
  city: string | null;
  area: Area | null;
  price: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  photo_url: string | null;
  /** true when we could read the listing page itself, not just the link text */
  fetched: boolean;
}

export interface Criteria {
  minBeds: number | null;
  maxPrice: number | null;
  minSqft: number | null;
  /** Things you check off by hand for each home, e.g. "3-car garage" */
  features: string[];
}

export const DEFAULT_CRITERIA: Criteria = {
  minBeds: 5,
  maxPrice: null,
  minSqft: null,
  features: ["3-car garage", "Basement", "Big yard", "Move-in ready"],
};

export type ScoreKey = "kitchen" | "yard" | "garage" | "layout";

export interface Scorecard {
  room: string;
  home_id: string;
  person: Person;
  kitchen: number | null;
  yard: number | null;
  garage: number | null;
  layout: number | null;
  updated_at: string;
}

export interface Photo {
  id: string;
  room: string;
  home_id: string;
  author: Person;
  path: string;
  created_at: string;
}

export interface Activity {
  id: string;
  room: string;
  actor: Person;
  message: string;
  home_id: string | null;
  created_at: string;
}

export type SwipeDirection = "left" | "right" | "up";

export interface SwipeCandidate {
  id: string;
  room: string;
  address: string;
  city: string | null;
  area: Area;
  price: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  photo_url: string | null;
  photo_urls: string[];
  photo_labels: string[];
  highlights: string[];
  zillow_url: string | null;
  realtor_url: string | null;
  listing_url: string | null;
  source: string | null;
  match_reasons: string[];
  added_at: string;
  home_id: string | null;
}

export interface Swipe {
  room: string;
  candidate_id: string;
  voter: "Ryan" | "Madison";
  direction: SwipeDirection;
  created_at: string;
}
