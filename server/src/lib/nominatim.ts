import { env } from '../config/env';

/**
 * OpenStreetMap's free Nominatim service allows at most one request a second from an app.
 * Every Nominatim call (place names for check-ins, place searches when Overpass is busy)
 * goes through this one queue, so the app never breaks that rule.
 */
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;

export const NOMINATIM = 'https://nominatim.openstreetmap.org';

/** Runs calls one at a time, at least 1.1 seconds apart. */
export function nominatimQueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + (env.isTest ? 0 : 1100) - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCall = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

/** For tests: forget the timing of the last call. */
export function resetNominatimQueue() {
  lastCall = 0;
  queue = Promise.resolve();
}
