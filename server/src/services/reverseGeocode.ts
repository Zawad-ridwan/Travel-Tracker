import { z } from 'zod';
import { COUNTRY_CODES, type LocateResponse } from '@tt/shared';
import { DAY, TtlCache } from '../lib/cache';
import { fetchJson } from '../lib/fetchJson';
import { env } from '../config/env';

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
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;

/** Runs calls one at a time, at least 1.1 seconds apart. */
function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + (env.isTest ? 0 : 1100) - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCall = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

export function locate(lat: number, lng: number): Promise<LocateResponse> {
  // About 100 m: close enough for a place name
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  return cache.getOrLoad(key, 30 * DAY, () =>
    throttled(async () => {
      const params = new URLSearchParams({
        format: 'jsonv2',
        lat: String(lat),
        lon: String(lng),
        zoom: '17',
        addressdetails: '1',
        'accept-language': 'en',
      });
      const json = reverseSchema.safeParse(
        await fetchJson(`https://nominatim.openstreetmap.org/reverse?${params}`, {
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

/** For tests: forget the timing of the last call. */
export function resetThrottleForTests() {
  lastCall = 0;
  queue = Promise.resolve();
}
