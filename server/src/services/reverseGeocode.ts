import { z } from 'zod';
import { COUNTRY_CODES, type LocateResponse } from '@tt/shared';
import { DAY, TtlCache } from '../lib/cache';
import { fetchJson } from '../lib/fetchJson';
import { NOMINATIM, nominatimQueue } from '../lib/nominatim';

/**
 * Names for coordinates ("you are at Lalbagh Fort, Dhaka, BD") from OpenStreetMap's free
 * Nominatim service (© OpenStreetMap contributors, ODbL). Its rules: at most one request
 * a second and a proper app name, so requests here queue up one by one and answers are cached.
 */

const reverseSchema = z.object({
  name: z.string().optional(),
  address: z.record(z.string(), z.string()).optional(),
});

const cache = new TtlCache<LocateResponse>(2000);

export function locate(lat: number, lng: number): Promise<LocateResponse> {
  // About 100 m: close enough for a place name
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  return cache.getOrLoad(key, 30 * DAY, () =>
    nominatimQueue(async () => {
      const params = new URLSearchParams({
        format: 'jsonv2',
        lat: String(lat),
        lon: String(lng),
        zoom: '17',
        addressdetails: '1',
        'accept-language': 'en',
      });
      const json = reverseSchema.safeParse(
        await fetchJson(`${NOMINATIM}/reverse?${params}`, {
          service: 'The place-name service',
        }),
      );
      const a = json.success ? (json.data.address ?? {}) : {};
      const name = json.success ? (json.data.name ?? '') : '';
      const city = a.city || a.town || a.village || a.municipality || a.county || a.state || '';
      const code = (a.country_code ?? '').toUpperCase();
      return {
        placeName: name || a.road || a.neighbourhood || a.suburb || city || 'Somewhere new',
        city,
        countryCode: COUNTRY_CODES.includes(code) ? code : null,
      };
    }),
  );
}
