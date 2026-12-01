import { z } from 'zod';
import {
  distanceMeters,
  EXPERIENCE_GROUPS,
  type ExperienceGroup,
  type ExperiencesResponse,
  type NearbyCategory,
  type OsmPlace,
} from '@tt/shared';
import { DAY, MINUTE, TtlCache } from '../lib/cache';
import { fetchJson, unavailable } from '../lib/fetchJson';

/**
 * Places from OpenStreetMap through the free Overpass API (© OpenStreetMap contributors, ODbL).
 * Overpass is shared by everyone, so answers are cached and queries kept small.
 */

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const SERVICE = 'The map data service';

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

async function runQuery(query: string): Promise<Element[]> {
  const json = responseSchema.safeParse(
    await fetchJson(OVERPASS, {
      service: SERVICE,
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      timeoutMs: 25_000,
    }),
  );
  if (!json.success) throw unavailable(SERVICE);
  return json.data.elements.flatMap((e) => {
    const parsed = elementSchema.safeParse(e);
    return parsed.success ? [parsed.data] : [];
  });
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

const nearbyCache = new TtlCache<OsmPlace[]>(1000);

/** Up to 40 places of one kind within about 1.2 km, nearest first. */
export function nearby(lat: number, lng: number, category: NearbyCategory): Promise<OsmPlace[]> {
  // About 100 m precision: people walking around share cache entries
  const la = Number(lat.toFixed(3));
  const lo = Number(lng.toFixed(3));
  return nearbyCache.getOrLoad(`${category}:${la},${lo}`, 10 * MINUTE, async () => {
    const parts = NEARBY_SELECTORS[category].map((sel) => `nwr${sel}(around:1200,${la},${lo});`).join('');
    const elements = await runQuery(`[out:json][timeout:20];(${parts});out tags center 120;`);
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

const experiencesCache = new TtlCache<ExperiencesResponse>(500);

/** Named places around a destination, a dozen per group, nearest first. */
export function experiences(lat: number, lng: number): Promise<ExperiencesResponse> {
  const la = Number(lat.toFixed(3));
  const lo = Number(lng.toFixed(3));
  return experiencesCache.getOrLoad(`${la},${lo}`, DAY, async () => {
    const near = (r: number, sel: string) => `nwr${sel}["name"](around:${r},${la},${lo});`;
    const query =
      '[out:json][timeout:25];(' +
      near(1500, '["amenity"~"^(restaurant|cafe|food_court|ice_cream)$"]') +
      near(2500, '["amenity"~"^(bar|pub|nightclub)$"]') +
      near(5000, '["amenity"="marketplace"]') +
      near(5000, '["shop"~"^(mall|department_store)$"]') +
      near(5000, '["tourism"~"^(museum|gallery|viewpoint|zoo|theme_park|attraction)$"]') +
      near(5000, '["historic"~"^(castle|fort|monument|ruins)$"]') +
      near(5000, '["amenity"="place_of_worship"]["wikidata"]') +
      near(5000, '["leisure"~"^(park|garden|nature_reserve)$"]["wikidata"]') +
      near(8000, '["natural"="beach"]') +
      ');out tags center 600;';

    const elements = await runQuery(query);
    const from = { lat: la, lng: lo };
    const buckets = new Map<ExperienceGroup, OsmPlace[]>();
    for (const e of elements) {
      const group = experienceGroup(e.tags ?? {});
      const place = group ? toPlace(e, from) : null;
      if (!group || !place) continue;
      buckets.set(group, [...(buckets.get(group) ?? []), place]);
    }

    return {
      groups: EXPERIENCE_GROUPS.map(({ id, label }) => ({
        id,
        label,
        places: dedupe(buckets.get(id) ?? [])
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 12),
      })),
    };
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
