import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '@tt/shared';
import { TtlCache } from '../lib/cache';
import { straightLineRoute } from './directions';
import { rankDestinations } from './feed';
import { experienceGroup } from './overpass';
import { largerImage, NOT_A_SIGHT } from './wiki';

describe('cache', () => {
  it('loads a value once and shares it', async () => {
    const cache = new TtlCache<number>();
    let loads = 0;
    const load = async () => ++loads;
    const [a, b] = await Promise.all([cache.getOrLoad('k', 1000, load), cache.getOrLoad('k', 1000, load)]);
    expect([a, b, loads]).toEqual([1, 1, 1]);
    expect(await cache.getOrLoad('k', 1000, load)).toBe(1);
  });

  it('does not keep failures', async () => {
    const cache = new TtlCache<number>();
    await expect(cache.getOrLoad('k', 1000, async () => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(await cache.getOrLoad('k', 1000, async () => 7)).toBe(7);
  });

  it('forgets the oldest entry when full', () => {
    const cache = new TtlCache<number>(2);
    cache.set('a', 1, 1000);
    cache.set('b', 2, 1000);
    cache.set('c', 3, 1000);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
  });
});

describe('guides', () => {
  it('tells sights from areas and stations', () => {
    expect(NOT_A_SIGHT.test('Buddhist temple in the city of Kyoto')).toBe(false);
    expect(NOT_A_SIGHT.test('Japanese railway station')).toBe(true);
    expect(NOT_A_SIGHT.test('Ward of Tokyo')).toBe(true);
  });

  it('asks for bigger photos', () => {
    expect(largerImage('https://upload.wikimedia.org/a/b/320px-X.jpg')).toBe('https://upload.wikimedia.org/a/b/960px-X.jpg');
    // Never wider than the original: Wikimedia would answer with an error
    expect(largerImage('https://u.org/thumb/a/X.jpg/330px-X.jpg', 960, { source: 'https://u.org/a/X.jpg', width: 700 })).toBe('https://u.org/a/X.jpg');
    // A small original the browser cannot show (e.g. TIFF) keeps the ready-made thumbnail
    expect(largerImage('https://u.org/thumb/a/X.tif/330px-X.tif.jpg', 960, { source: 'https://u.org/a/X.tif', width: 700 })).toBe('https://u.org/thumb/a/X.tif/330px-X.tif.jpg');
    expect(largerImage('https://u.org/thumb/a/X.jpg/330px-X.jpg', 960, { source: 'https://u.org/a/X.jpg', width: 4000 })).toBe('https://u.org/thumb/a/X.jpg/960px-X.jpg');
    expect(largerImage(undefined)).toBeNull();
  });
});

describe('local experiences', () => {
  it('sorts OpenStreetMap places into groups', () => {
    expect(experienceGroup({ amenity: 'restaurant' })).toBe('food');
    expect(experienceGroup({ amenity: 'pub' })).toBe('nightlife');
    expect(experienceGroup({ tourism: 'museum' })).toBe('culture');
    expect(experienceGroup({ historic: 'castle' })).toBe('culture');
    expect(experienceGroup({ tourism: 'viewpoint' })).toBe('outdoors');
    expect(experienceGroup({ amenity: 'marketplace' })).toBe('shopping');
    expect(experienceGroup({ shop: 'bakery' })).toBeNull();
  });
});

describe('routes without a routing service', () => {
  it('adds up straight-line legs with a detour factor', () => {
    const r = straightLineRoute({
      profile: 'drive',
      points: [
        { lat: 0, lng: 0 },
        { lat: 0, lng: 1 },
      ],
    });
    // 1° of longitude at the equator is about 111 km; × 1.3 for real roads
    expect(r.distance).toBeGreaterThan(144_000);
    expect(r.distance).toBeLessThan(146_000);
    expect(r.duration).toBe(Math.round(r.distance / (35 / 3.6)));
    expect(r.approximate).toBe(true);
  });
});

describe('explore ranking', () => {
  it('mixes everything for visitors and is the same all day', () => {
    const a = rankDestinations(null, '2026-10-13').map((r) => r.destination.slug);
    const b = rankDestinations(null, '2026-10-13').map((r) => r.destination.slug);
    expect(a).toEqual(b);
    expect(a).toHaveLength(DESTINATIONS.length);
  });

  it('favours matching styles and skips countries already visited', () => {
    const ranked = rankDestinations(
      { travelStyles: ['adventure'], homeCountry: 'BD', dreamDestination: '', visitedCountries: ['NP'] },
      '2026-10-13',
    );
    const top = ranked[0]!;
    expect(top.destination.styles).toContain('adventure');
    expect(top.reason).toBe('Because you like adventure');
    // Kathmandu (adventure) loses 2 points because Nepal is already visited
    const score = (list: typeof ranked) => list.find((r) => r.destination.slug === 'kathmandu')!.score;
    const fresh = rankDestinations(
      { travelStyles: ['adventure'], homeCountry: 'BD', dreamDestination: '', visitedCountries: [] },
      '2026-10-13',
    );
    expect(score(fresh) - score(ranked)).toBeCloseTo(2);
  });
});
