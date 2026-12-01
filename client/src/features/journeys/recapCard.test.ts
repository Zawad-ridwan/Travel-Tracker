import { describe, expect, it } from 'vitest';
import type { RecapResponse } from '@tt/shared';
import { projectRoute, recapSvg } from './recapCard';

const RECAP: RecapResponse = {
  trip: {
    id: 't1',
    title: 'Japan <3 & more',
    destination: 'Kyoto',
    countryCode: 'JP',
    startDate: '2026-11-01',
    endDate: '2026-11-04',
    cover: 'ocean',
    currency: 'JPY',
    budget: 100000,
    finishedAt: '2026-11-05T10:00:00.000Z',
  },
  days: 4,
  checkIns: [],
  km: 43.2,
  co2Kg: 1.5,
  ecoScore: 79,
  countries: ['JP'],
  cities: 2,
  photos: [],
  spent: 52000,
  plans: 6,
  newStamps: ['JP'],
};

describe('recap card', () => {
  it('fits a route inside its box, keeping the shape', () => {
    const box = { x: 100, y: 100, w: 400, h: 200 };
    const points = projectRoute(
      [
        { lat: 35, lng: 135 },
        { lat: 35, lng: 136 },
        { lat: 34.5, lng: 135.5 },
      ],
      box,
    );
    for (const p of points) {
      expect(p.x).toBeGreaterThanOrEqual(100);
      expect(p.x).toBeLessThanOrEqual(500);
      expect(p.y).toBeGreaterThanOrEqual(100);
      expect(p.y).toBeLessThanOrEqual(300);
    }
    // North is up: the southern point is lower on the card
    expect(points[2]!.y).toBeGreaterThan(points[0]!.y);
  });

  it('handles a single point and no points', () => {
    expect(projectRoute([], { x: 0, y: 0, w: 10, h: 10 })).toEqual([]);
    expect(projectRoute([{ lat: 1, lng: 1 }], { x: 0, y: 0, w: 10, h: 10 })).toHaveLength(1);
  });

  it('draws the stats and escapes the title', () => {
    const svg = recapSvg(RECAP);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('Japan &#60;3 &#38; more');
    expect(svg).toContain('>43.2<');
    expect(svg).toContain('>79<');
    expect(svg).toContain('No check-ins on this trip');
  });
});
