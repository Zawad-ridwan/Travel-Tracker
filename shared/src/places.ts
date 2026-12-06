/**
 * Places, guides, weather, nearby essentials and routes (Phase 3).
 * All of it comes from free, open services through our own API, which caches the answers.
 */

/** A city or town found by search (Open-Meteo geocoding, based on GeoNames) or from our curated list. */
export interface PlaceResult {
  /** "g2643743" for a GeoNames place, or a curated slug like "kyoto". */
  id: string;
  name: string;
  /** State or region, e.g. "Sylhet Division". */
  region: string;
  country: string;
  countryCode: string | null;
  lat: number;
  lng: number;
  /** IANA time zone, e.g. "Asia/Dhaka". */
  timezone: string | null;
  population: number | null;
}

export interface PlaceSearchResponse {
  results: PlaceResult[];
}

/** The introduction to a place, from Wikivoyage (preferred) or Wikipedia. */
export interface PlaceSummary {
  title: string;
  extract: string;
  url: string;
  source: 'wikivoyage' | 'wikipedia';
  image: string | null;
}

/** A sight near a place: a Wikipedia article with coordinates. */
export interface Sight {
  id: string;
  title: string;
  description: string;
  extract: string;
  lat: number;
  lng: number;
  image: string | null;
  url: string;
  /** Distance from the place's centre, in metres. */
  distance: number;
}

export interface DestinationResponse {
  place: PlaceResult;
  summary: PlaceSummary | null;
  sights: Sight[];
}

/** A shop, café, museum… from OpenStreetMap. */
export interface OsmPlace {
  /** "n123", "w456" or "r789" (OpenStreetMap node, way or relation). */
  id: string;
  name: string;
  /** What it is, e.g. "Café" or "Museum". */
  type: string;
  lat: number;
  lng: number;
  /** Metres from the search point. */
  distance: number;
  address: string;
  cuisine: string;
  openingHours: string;
  website: string;
}

/** Local experiences around a destination, grouped. */
export const EXPERIENCE_GROUPS = [
  { id: 'food', label: 'Food & drink' },
  { id: 'culture', label: 'Culture' },
  { id: 'outdoors', label: 'Outdoors & views' },
  { id: 'nightlife', label: 'Nightlife' },
  { id: 'shopping', label: 'Markets & shopping' },
] as const;
export type ExperienceGroup = (typeof EXPERIENCE_GROUPS)[number]['id'];

export const EXPERIENCE_GROUP_IDS = EXPERIENCE_GROUPS.map((g) => g.id) as [ExperienceGroup, ...ExperienceGroup[]];

/** One kind of local experience (each tab loads on its own, so busy map servers answer quickly). */
export interface ExperienceGroupResponse {
  group: ExperienceGroup;
  places: OsmPlace[];
}

/** Everyday essentials around the traveller. */
export const NEARBY_CATEGORIES = [
  { id: 'cafe', label: 'Cafés' },
  { id: 'food', label: 'Food' },
  { id: 'atm', label: 'ATMs & banks' },
  { id: 'pharmacy', label: 'Pharmacies' },
  { id: 'toilets', label: 'Toilets' },
  { id: 'hospital', label: 'Hospitals' },
  { id: 'supermarket', label: 'Groceries' },
  { id: 'transit', label: 'Transit stops' },
] as const;
export type NearbyCategory = (typeof NEARBY_CATEGORIES)[number]['id'];
export const NEARBY_CATEGORY_IDS = NEARBY_CATEGORIES.map((c) => c.id) as [NearbyCategory, ...NearbyCategory[]];

export interface NearbyResponse {
  places: OsmPlace[];
}

/* ---------------- Weather (Open-Meteo) ---------------- */

export interface WeatherDay {
  date: string;
  /** WMO weather code. */
  code: number;
  max: number;
  min: number;
  /** 0–100 */
  rainChance: number | null;
  sunrise: string;
  sunset: string;
}

export interface WeatherResponse {
  timezone: string;
  current: {
    time: string;
    temperature: number;
    feelsLike: number;
    humidity: number;
    wind: number;
    code: number;
    isDay: boolean;
  };
  days: WeatherDay[];
}

/* ---------------- Routes ---------------- */

export const ROUTE_PROFILES = [
  { id: 'walk', label: 'Walk', kmh: 4.8 },
  { id: 'cycle', label: 'Cycle', kmh: 15 },
  { id: 'drive', label: 'Drive', kmh: 35 },
] as const;
export type RouteProfile = (typeof ROUTE_PROFILES)[number]['id'];
export const ROUTE_PROFILE_IDS = ROUTE_PROFILES.map((p) => p.id) as [RouteProfile, ...RouteProfile[]];

export interface RouteResponse {
  profile: RouteProfile;
  /** True when no routing service was available: straight lines and estimated times. */
  approximate: boolean;
  distance: number;
  duration: number;
  /** The line to draw, as [lat, lng] pairs. */
  line: [number, number][];
  legs: { distance: number; duration: number }[];
}

/* ---------------- Explore feed ---------------- */

export interface FeedItem {
  id: string;
  name: string;
  countryCode: string;
  region: string;
  blurb: string;
  image: string | null;
  /** Why it was picked, e.g. "Because you like food & drink". */
  reason: string;
}

export interface FeedResponse {
  personalised: boolean;
  items: FeedItem[];
}

/* ---------------- Wishlist and map ---------------- */

export const SAVED_KINDS = ['city', 'sight', 'place'] as const;
export type SavedKind = (typeof SAVED_KINDS)[number];

/** A place on the wishlist. */
export interface SavedPlace {
  id: string;
  name: string;
  kind: SavedKind;
  lat: number;
  lng: number;
  countryCode: string | null;
  /** Where it came from, so it is saved only once: "g123", "wp:456", "osm:n789". */
  ref: string;
  /** For cities: the address of its page in the app, e.g. "/places/g123". */
  link: string | null;
  createdAt: string;
}

export interface SavedListResponse {
  places: SavedPlace[];
}

export interface SavedPlaceResponse {
  place: SavedPlace;
}

export type CountryStatus = 'visited' | 'wishlist' | 'none';

/** Everything personal shown on the Map tab. */
export interface MapLayersResponse {
  trips: {
    id: string;
    title: string;
    countryCode: string | null;
    lat: number;
    lng: number;
    startDate: string;
    endDate: string;
  }[];
  plans: {
    id: string;
    tripId: string;
    tripTitle: string;
    title: string;
    kind: string;
    lat: number;
    lng: number;
    date: string | null;
  }[];
  saved: SavedPlace[];
  /** Check-ins, oldest first (drawn as journey lines per trip). */
  checkIns: { id: string; tripId: string | null; placeName: string; lat: number; lng: number; localDate: string }[];
  countries: {
    /** Marked by the user. */
    visited: string[];
    wishlist: string[];
    /** Countries of trips that have started. */
    fromTrips: string[];
  };
}

/** Countries in the world, for "x% of the world visited" (193 UN members + 2 observers). */
export const WORLD_COUNTRY_COUNT = 195;

/* ---------------- Geometry ---------------- */

/** Distance between two points on Earth, in metres. */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
