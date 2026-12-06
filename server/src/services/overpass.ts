import { z } from 'zod';
import {
  distanceMeters,
  type ExperienceGroup,
  type NearbyCategory,
  type OsmPlace,
} from '@tt/shared';
import { DAY, MINUTE, TtlCache } from '../lib/cache';
import { env } from '../config/env';
import { fetchJson, unavailable } from '../lib/fetchJson';
import { NOMINATIM, nominatimQueue } from '../lib/nominatim';

/**
 * Places from OpenStreetMap through the free Overpass API (© OpenStreetMap contributors, ODbL).
 * Overpass is shared by everyone, so answers are cached and queries kept small.
 */

const SERVICE = 'The map data service';

/**
 * Public Overpass servers, tried in turn. The main one (overpass-api.de) is often overloaded
 * and answers 504, so the app starts with whichever server answered last time and moves on
 * to the next when one fails. OVERPASS_URLS in server/.env replaces the list.
 */
export const OVERPASS_ENDPOINTS = env.OVERPASS_URLS
  ? env.OVERPASS_URLS.split(',').map((u) => u.trim()).filter(Boolean)
  : [
      'https://overpass.private.coffee/api/interpreter',
      'https://overpass-api.de/api/interpreter',
      'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    ];

/** A server that just failed is skipped for a little while. */
const COOL_DOWN = 2 * MINUTE;
const failedAt = new Map<string, number>();
let preferred = 0;

/** The order to try servers in: last good one first, servers that just failed last. */
export function endpointOrder(now = Date.now()) {
  const list = OVERPASS_ENDPOINTS.map((_, i) => OVERPASS_ENDPOINTS[(preferred + i) % OVERPASS_ENDPOINTS.length]!);
  const resting = (url: string) => now - (failedAt.get(url) ?? 0) < COOL_DOWN;
  return [...list.filter((u) => !resting(u)), ...list.filter(resting)];
}

/** Forgets which servers failed (used between tests). */
export function resetOverpassServers() {
  failedAt.clear();
  preferred = 0;
  lastAllFailed = 0;
}

const elementSchema = z.object({
  type: z.enum(['node', 'way', 'relation']),
  id: z.number(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  center: z.object({ lat: z.number(), lon: z.number() }).optional(),
  tags: z.record(z.string(), z.string()).optional(),
});
type Element = z.infer<typeof elementSchema>;

const responseSchema = z.object({ elements: z.array(z.unknown()) });

/** When a query last failed on every server it tried (0 = the last query worked). */
let lastAllFailed = 0;

/** Overpass let us down in the last couple of minutes (busy, or blocked from this network). */
export function overpassResting(now = Date.now()) {
  return now - lastAllFailed < COOL_DOWN;
}

/** Runs a query on the first server that answers. `timeoutMs` is per server. */
async function runQuery(query: string, timeoutMs: number, maxServers = OVERPASS_ENDPOINTS.length): Promise<Element[]> {
  for (const url of endpointOrder().slice(0, maxServers)) {
    try {
      const json = responseSchema.safeParse(
        await fetchJson(url, {
          service: SERVICE,
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
          timeoutMs,
        }),
      );
      // A busy server can answer 200 with an error message instead of data
      if (!json.success) throw unavailable(SERVICE);
      failedAt.delete(url);
      preferred = OVERPASS_ENDPOINTS.indexOf(url);
      lastAllFailed = 0;
      return json.data.elements.flatMap((e) => {
        const parsed = elementSchema.safeParse(e);
        return parsed.success ? [parsed.data] : [];
      });
    } catch {
      failedAt.set(url, Date.now());
    }
  }
  lastAllFailed = Date.now();
  throw unavailable(SERVICE);
}

/* ---------------- Fallback: Nominatim ---------------- */

/**
 * When the Overpass servers are busy or blocked from the server's network, places come from
 * Nominatim instead (also OpenStreetMap, also free). It searches by kind ("[cafe]") inside a box
 * and returns its best matches, not every place, so it is the second choice. One request a
 * second, shared with check-ins (lib/nominatim.ts).
 */
const nominatimResultSchema = z.object({
  osm_type: z.enum(['node', 'way', 'relation']),
  osm_id: z.number(),
  lat: z.coerce.number(),
  lon: z.coerce.number(),
  category: z.string(),
  type: z.string(),
  name: z.string().optional(),
  address: z.record(z.string(), z.string()).optional(),
  extratags: z.record(z.string(), z.string()).nullable().optional(),
});

/** Turns a Nominatim answer into the same shape as an Overpass element, so the rest is shared. */
function fromNominatim(r: z.infer<typeof nominatimResultSchema>): Element {
  const a = r.address ?? {};
  const tags: Record<string, string> = { ...(r.extratags ?? {}), [r.category]: r.type };
  if (r.name) tags.name = r.name;
  if (a.road) tags['addr:street'] = a.road;
  if (a.house_number) tags['addr:housenumber'] = a.house_number;
  const city = a.city || a.town || a.village || a.suburb;
  if (city) tags['addr:city'] = city;
  return { type: r.osm_type, id: r.osm_id, lat: r.lat, lon: r.lon, tags };
}

/** Searches for each kind of place ("cafe", "museum"…) within `radius` metres. */
export async function searchNominatim(phrases: string[], lat: number, lng: number, radius: number): Promise<Element[]> {
  const dLat = radius / 111_320;
  const dLng = radius / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const viewbox = [lng - dLng, lat + dLat, lng + dLng, lat - dLat].map((n) => n.toFixed(5)).join(',');

  const answers = await Promise.allSettled(
    phrases.map((phrase) =>
      nominatimQueue(() =>
        fetchJson(
          `${NOMINATIM}/search?${new URLSearchParams({
            q: `[${phrase}]`,
            format: 'jsonv2',
            viewbox,
            bounded: '1',
            limit: '40',
            extratags: '1',
            addressdetails: '1',
            'accept-language': 'en',
          })}`,
          { service: SERVICE, timeoutMs: 10_000 },
        ),
      ),
    ),
  );
  if (answers.every((a) => a.status === 'rejected')) throw unavailable(SERVICE);

  return answers.flatMap((a) =>
    a.status === 'fulfilled' && Array.isArray(a.value)
      ? a.value.flatMap((item) => {
          const parsed = nominatimResultSchema.safeParse(item);
          return parsed.success ? [fromNominatim(parsed.data)] : [];
        })
      : [],
  );
}

/**
 * Overpass first (complete lists); Nominatim when Overpass fails. While every Overpass server
 * is resting after failures, it goes straight to Nominatim, so pages don't wait for timeouts.
 */
async function findPlaces(
  overpass: { query: string; timeoutMs: number },
  nominatim: { phrases: string[]; lat: number; lng: number; radius: number },
): Promise<Element[]> {
  if (!overpassResting()) {
    try {
      return await runQuery(overpass.query, overpass.timeoutMs, 2);
    } catch {
      // Fall back below
    }
  }
  return searchNominatim(nominatim.phrases, nominatim.lat, nominatim.lng, nominatim.radius);
}

/** What a tag combination is called in the app. */
const TYPE_NAMES: Record<string, string> = {
  'amenity=cafe': 'Café',
  'amenity=restaurant': 'Restaurant',
  'amenity=fast_food': 'Fast food',
  'amenity=food_court': 'Food court',
  'amenity=ice_cream': 'Ice cream',
  'amenity=atm': 'ATM',
  'amenity=bank': 'Bank',
  'amenity=bureau_de_change': 'Money exchange',
  'amenity=pharmacy': 'Pharmacy',
  'amenity=toilets': 'Toilets',
  'amenity=hospital': 'Hospital',
  'amenity=clinic': 'Clinic',
  'amenity=doctors': 'Doctor',
  'amenity=bar': 'Bar',
  'amenity=pub': 'Pub',
  'amenity=nightclub': 'Nightclub',
  'amenity=marketplace': 'Market',
  'amenity=bus_station': 'Bus station',
  'amenity=place_of_worship': 'Place of worship',
  'amenity=theatre': 'Theatre',
  'shop=supermarket': 'Supermarket',
  'shop=convenience': 'Convenience store',
  'shop=greengrocer': 'Greengrocer',
  'shop=mall': 'Shopping centre',
  'shop=department_store': 'Department store',
  'tourism=museum': 'Museum',
  'tourism=gallery': 'Gallery',
  'tourism=viewpoint': 'Viewpoint',
  'tourism=zoo': 'Zoo',
  'tourism=theme_park': 'Theme park',
  'tourism=attraction': 'Attraction',
  'historic=castle': 'Castle',
  'historic=fort': 'Fort',
  'historic=monument': 'Monument',
  'historic=ruins': 'Ruins',
  'leisure=park': 'Park',
  'leisure=garden': 'Garden',
  'leisure=nature_reserve': 'Nature reserve',
  'leisure=beach_resort': 'Beach',
  'natural=beach': 'Beach',
  'railway=station': 'Train station',
  'public_transport=station': 'Station',
  'highway=bus_stop': 'Bus stop',
};

const TYPE_KEYS = ['amenity', 'shop', 'tourism', 'historic', 'leisure', 'natural', 'railway', 'public_transport', 'highway'];

function typeOf(tags: Record<string, string>) {
  for (const key of TYPE_KEYS) {
    const value = tags[key];
    if (value && TYPE_NAMES[`${key}=${value}`]) return { key, value, label: TYPE_NAMES[`${key}=${value}`]! };
  }
  return null;
}

function toPlace(e: Element, from: { lat: number; lng: number }, fallbackName?: string): OsmPlace | null {
  const tags = e.tags ?? {};
  const lat = e.lat ?? e.center?.lat;
  const lng = e.lon ?? e.center?.lon;
  const type = typeOf(tags);
  if (lat === undefined || lng === undefined || !type) return null;
  const name = tags['name:en'] || tags.name || fallbackName || type.label;
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  return {
    id: `${e.type[0]}${e.id}`,
    name,
    type: type.label,
    lat,
    lng,
    distance: Math.round(distanceMeters(from, { lat, lng })),
    address: [street, tags['addr:city']].filter(Boolean).join(', '),
    cuisine: (tags.cuisine ?? '').replace(/;/g, ', ').replace(/_/g, ' '),
    openingHours: tags.opening_hours ?? '',
    website: tags.website ?? tags['contact:website'] ?? '',
  };
}

/* ---------------- Nearby essentials ---------------- */

const NEARBY_SELECTORS: Record<NearbyCategory, string[]> = {
  cafe: ['["amenity"="cafe"]'],
  food: ['["amenity"~"^(restaurant|fast_food|food_court)$"]'],
  atm: ['["amenity"~"^(atm|bank|bureau_de_change)$"]'],
  pharmacy: ['["amenity"="pharmacy"]'],
  toilets: ['["amenity"="toilets"]'],
  hospital: ['["amenity"~"^(hospital|clinic|doctors)$"]'],
  supermarket: ['["shop"~"^(supermarket|convenience|greengrocer)$"]'],
  transit: ['["railway"="station"]', '["public_transport"="station"]', '["amenity"="bus_station"]', '["highway"="bus_stop"]["name"]'],
};

/** The same kinds of place, as Nominatim words (fallback). */
const NEARBY_PHRASES: Record<NearbyCategory, string[]> = {
  cafe: ['cafe'],
  food: ['restaurant', 'fast food'],
  atm: ['atm', 'bank'],
  pharmacy: ['pharmacy'],
  toilets: ['toilets'],
  hospital: ['hospital', 'clinic'],
  supermarket: ['supermarket', 'convenience store'],
  transit: ['bus station', 'railway station'],
};

const nearbyCache = new TtlCache<OsmPlace[]>(1000);

/** Up to 40 places of one kind within about 1.2 km, nearest first. */
export function nearby(lat: number, lng: number, category: NearbyCategory): Promise<OsmPlace[]> {
  // About 100 m precision: people walking around share cache entries
  const la = Number(lat.toFixed(3));
  const lo = Number(lng.toFixed(3));
  return nearbyCache.getOrLoad(`${category}:${la},${lo}`, 10 * MINUTE, async () => {
    const parts = NEARBY_SELECTORS[category].map((sel) => `nwr${sel}(around:1200,${la},${lo});`).join('');
    const elements = await findPlaces(
      { query: `[out:json][timeout:10];(${parts});out tags center 120;`, timeoutMs: 11_000 },
      { phrases: NEARBY_PHRASES[category], lat: la, lng: lo, radius: 1200 },
    );
    return dedupe(elements.flatMap((e) => toPlace(e, { lat: la, lng: lo }) ?? []))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 40);
  });
}

/* ---------------- Local experiences ---------------- */

/** Which group a place belongs to on a destination's "Local experiences" tab. */
export function experienceGroup(tags: Record<string, string>): ExperienceGroup | null {
  const { amenity, tourism, historic, leisure, shop } = tags;
  if (amenity && /^(restaurant|cafe|food_court|ice_cream)$/.test(amenity)) return 'food';
  if (amenity && /^(bar|pub|nightclub)$/.test(amenity)) return 'nightlife';
  if (amenity === 'marketplace' || (shop && /^(mall|department_store)$/.test(shop))) return 'shopping';
  if ((tourism && /^(museum|gallery)$/.test(tourism)) || historic || amenity === 'theatre' || amenity === 'place_of_worship') {
    return 'culture';
  }
  if ((tourism && /^(viewpoint|zoo|theme_park|attraction)$/.test(tourism)) || leisure || tags.natural === 'beach') {
    return 'outdoors';
  }
  return null;
}

/**
 * One small query per group. A single query for everything within several kilometres was too
 * heavy: busy Overpass servers gave up on it. Named places only; buildings and points ("nw")
 * except for parks, which are often mapped as relations.
 */
const EXPERIENCE_QUERIES: Record<ExperienceGroup, [radius: number, selector: string][]> = {
  food: [[1000, 'nw["amenity"~"^(restaurant|cafe|food_court|ice_cream)$"]["name"]']],
  nightlife: [[1500, 'nw["amenity"~"^(bar|pub|nightclub)$"]["name"]']],
  shopping: [
    [3000, 'nw["amenity"="marketplace"]["name"]'],
    [3000, 'nw["shop"~"^(mall|department_store)$"]["name"]'],
  ],
  culture: [
    [3000, 'nw["tourism"~"^(museum|gallery)$"]["name"]'],
    [3000, 'nw["historic"~"^(castle|fort|monument|ruins)$"]["name"]'],
    [3000, 'nw["amenity"="theatre"]["name"]'],
    [3000, 'nw["amenity"="place_of_worship"]["name"]["wikidata"]'],
  ],
  outdoors: [
    [3000, 'nw["tourism"~"^(viewpoint|zoo|theme_park|attraction)$"]["name"]'],
    [3000, 'nwr["leisure"~"^(park|garden|nature_reserve)$"]["name"]["wikidata"]'],
    [5000, 'nw["natural"="beach"]["name"]'],
  ],
};

/** The same groups as Nominatim words (fallback), with how far to look. */
const EXPERIENCE_PHRASES: Record<ExperienceGroup, { radius: number; phrases: string[] }> = {
  food: { radius: 1500, phrases: ['restaurant', 'cafe'] },
  nightlife: { radius: 2000, phrases: ['bar', 'pub', 'nightclub'] },
  shopping: { radius: 3000, phrases: ['marketplace', 'mall', 'department store'] },
  culture: { radius: 3000, phrases: ['museum', 'monument', 'castle', 'art gallery'] },
  outdoors: { radius: 4000, phrases: ['park', 'viewpoint', 'attraction', 'beach'] },
};

const experiencesCache = new TtlCache<OsmPlace[]>(1000);

/** Named places of one kind around a destination, up to 15, nearest first. */
export function experiences(lat: number, lng: number, group: ExperienceGroup): Promise<OsmPlace[]> {
  const la = Number(lat.toFixed(3));
  const lo = Number(lng.toFixed(3));
  return experiencesCache.getOrLoad(`${group}:${la},${lo}`, DAY, async () => {
    const parts = EXPERIENCE_QUERIES[group].map(([radius, sel]) => `${sel}(around:${radius},${la},${lo});`).join('');
    const elements = await findPlaces(
      { query: `[out:json][timeout:12];(${parts});out tags center 150;`, timeoutMs: 13_000 },
      { ...EXPERIENCE_PHRASES[group], lat: la, lng: lo },
    );
    const from = { lat: la, lng: lo };
    const places = elements.flatMap((e) => {
      const tags = e.tags ?? {};
      // Named places of this group only
      return tags.name && experienceGroup(tags) === group ? (toPlace(e, from) ?? []) : [];
    });
    return dedupe(places)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 15);
  });
}

/** The same place is sometimes mapped twice (a point and a building). */
function dedupe(places: OsmPlace[]) {
  const seen = new Set<string>();
  return places.filter((p) => {
    const key = `${p.name.toLowerCase()}|${p.type}`;
    if (seen.has(key) && p.name !== p.type) return false;
    seen.add(key);
    return true;
  });
}
