/**
 * A small in-memory cache with expiry times, used for answers from outside services
 * (guides, weather, map data) so we stay well inside their free limits.
 * It lives in the server's memory: a restart empties it, which is fine.
 */

interface Entry<T> {
  value: T;
  expires: number;
}

const allCaches: TtlCache<unknown>[] = [];

export class TtlCache<T> {
  private entries = new Map<string, Entry<T>>();
  private inflight = new Map<string, Promise<T>>();

  /** `maxEntries` keeps memory in check: the oldest entries are dropped first. */
  constructor(private maxEntries = 500) {
    allCaches.push(this as TtlCache<unknown>);
  }

  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expires < Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number) {
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.set(key, { value, expires: Date.now() + ttlMs });
  }

  /** Returns the cached value, or loads it once (requests at the same moment share one load). */
  async getOrLoad(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
    const hit = this.get(key);
    if (hit !== undefined) return hit;

    let pending = this.inflight.get(key);
    if (!pending) {
      pending = load()
        .then((value) => {
          this.set(key, value, ttlMs);
          return value;
        })
        .finally(() => this.inflight.delete(key));
      this.inflight.set(key, pending);
    }
    return pending;
  }

  clear() {
    this.entries.clear();
    this.inflight.clear();
  }
}

/** Empties every cache (used between tests). */
export function clearAllCaches() {
  for (const cache of allCaches) cache.clear();
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
