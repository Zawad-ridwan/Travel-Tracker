import { z } from 'zod';
import { COUNTRY_CODES, countryName, DESTINATIONS, findDestination, type PlaceResult } from '@tt/shared';
import { DAY, TtlCache } from '../lib/cache';
import { fetchJson, unavailable } from '../lib/fetchJson';
import { HttpError } from '../middleware/errors';

/**
 * Finding places: Open-Meteo's free geocoding API (based on GeoNames, no key needed)
 * plus our own curated destinations. Data licence: CC BY 4.0, credited in the app.
 */

const GEOCODING = 'https://geocoding-api.open-meteo.com/v1';
const SERVICE = 'The place search service';

const geoResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  country_code: z.string().optional(),
  country: z.string().optional(),
  admin1: z.string().optional(),
  timezone: z.string().optional(),
  population: z.number().optional(),
});
type GeoResult = z.infer<typeof geoResultSchema>;

const searchSchema = z.object({ results: z.array(z.unknown()).optional() });

function toPlace(r: GeoResult): PlaceResult {
  const code = r.country_code?.toUpperCase() ?? null;
  const countryCode = code && COUNTRY_CODES.includes(code) ? code : null;
  return {
    id: `g${r.id}`,
    name: r.name,
    region: r.admin1 ?? '',
    country: r.country ?? countryName(countryCode) ?? '',
    countryCode,
    lat: r.latitude,
    lng: r.longitude,
    timezone: r.timezone ?? null,
    population: r.population ?? null,
  };
}

/** Results that don't match the expected shape are skipped rather than failing the search. */
function readResults(list: unknown[]) {
  return list.flatMap((item) => {
    const parsed = geoResultSchema.safeParse(item);
    return parsed.success ? [toPlace(parsed.data)] : [];
  });
}

const searchCache = new TtlCache<PlaceResult[]>(1000);
const placeCache = new TtlCache<PlaceResult>(2000);

/** Cities and towns matching a name, biggest first. */
export function searchPlaces(query: string) {
  const q = query.trim().toLowerCase();
  return searchCache.getOrLoad(q, DAY, async () => {
    const url = `${GEOCODING}/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`;
    const json = searchSchema.safeParse(await fetchJson(url, { service: SERVICE }));
    if (!json.success) throw unavailable(SERVICE);
    const results = readResults(json.data.results ?? []);
    // Curated destinations have the richest pages: use them in place of the same spot,
    // and put any other matching ones first
    const curated = curatedMatches(q);
    const merged = results.map((r) => curated.find((c) => sameSpot(r, c)) ?? r);
    const extra = curated.filter((c) => !merged.includes(c));
    return [...new Set([...extra, ...merged])].slice(0, 10);
  });
}

function curatedMatches(q: string): PlaceResult[] {
  return DESTINATIONS.filter((d) => d.name.toLowerCase().startsWith(q)).flatMap((d) => {
    const place = curatedPlace(d.slug);
    return place ? [place] : [];
  });
}

function sameSpot(a: PlaceResult, b: PlaceResult) {
  return Math.abs(a.lat - b.lat) < 0.2 && Math.abs(a.lng - b.lng) < 0.2;
}

/** A curated destination as a place, or undefined. */
export function curatedPlace(slug: string): PlaceResult | undefined {
  const d = findDestination(slug);
  if (!d) return undefined;
  return {
    id: d.slug,
    name: d.name,
    region: d.region,
    country: countryName(d.countryCode) ?? '',
    countryCode: d.countryCode,
    lat: d.lat,
    lng: d.lng,
    timezone: d.timezone,
    population: null,
  };
}

/** Looks up a place by its id ("g123" or a curated slug). 404 if unknown. */
export async function getPlace(id: string): Promise<PlaceResult> {
  const fromList = curatedPlace(id);
  if (fromList) return fromList;

  const match = /^g(\d{1,10})$/.exec(id);
  if (!match) throw new HttpError(404, 'Place not found', 'NOT_FOUND');

  return placeCache.getOrLoad(id, 7 * DAY, async () => {
    const json = await fetchJson(`${GEOCODING}/get?id=${match[1]}`, { service: SERVICE, allow404: true });
    // The answer is the place itself (some versions wrap it in "results")
    const wrapped = searchSchema.safeParse(json);
    const raw = wrapped.success && wrapped.data.results ? wrapped.data.results[0] : json;
    const parsed = geoResultSchema.safeParse(raw);
    if (!parsed.success) throw new HttpError(404, 'Place not found', 'NOT_FOUND');
    return toPlace(parsed.data);
  });
}
