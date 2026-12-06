import { describe, expect, it } from 'vitest';
import type { FeatureCollection } from 'geojson';
import { flatWorldShapes, unwrapRing } from './worldShapes';

describe('unwrapRing', () => {
  it('leaves ordinary shapes alone', () => {
    const ring = [
      [10, 10],
      [20, 10],
      [20, 20],
      [10, 10],
    ];
    expect(unwrapRing(ring)).toEqual(ring);
  });

  it('joins a shape that crosses 180° (Fiji-like)', () => {
    const ring = [
      [178, -17],
      [-179, -17],
      [-179, -18],
      [178, -18],
      [178, -17],
    ];
    expect(unwrapRing(ring).map((p) => p[0])).toEqual([178, 181, 181, 178, 178]);
  });

  it('moves a shape that ends up mostly past 180° back to the main world', () => {
    const ring = [
      [-170, 65],
      [-175, 66],
      [179, 66],
      [-170, 65],
    ];
    expect(unwrapRing(ring).map((p) => p[0])).toEqual([-170, -175, -181, -170]);
  });
});

describe('flatWorldShapes', () => {
  const shapes: FeatureCollection = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', id: '010', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-180, -80], [0, -80], [180, -80], [-180, -80]]] } },
      { type: 'Feature', id: '250', properties: {}, geometry: { type: 'Polygon', coordinates: [[[0, 45], [5, 45], [5, 50], [0, 45]]] } },
      {
        type: 'Feature',
        id: '999',
        properties: {},
        // A ring round the North Pole
        geometry: { type: 'Polygon', coordinates: [[[-180, 85], [-60, 85], [60, 85], [180, 85]]] },
      },
    ],
  };

  it('drops Antarctica and shapes that go round the world, keeps the rest', () => {
    expect(flatWorldShapes(shapes).features.map((f) => f.id)).toEqual(['250']);
  });
});
