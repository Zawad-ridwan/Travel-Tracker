import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';

/** Antarctica's outline wraps round the South Pole, which a flat map draws as a line across the bottom. */
const ANTARCTICA = '010';

/**
 * The country outlines are drawn for a globe, so a few (Russia, Fiji, …) jump from +180° to −180°
 * longitude in the middle of a shape. A flat map draws that jump as a line across the whole world.
 * This joins the shape up again: after a jump, longitudes carry on past 180° (e.g. 190° instead of −170°),
 * which Leaflet draws in the right place.
 */
export function unwrapRing(ring: Position[]): Position[] {
  let shift = 0;
  let previous: number | null = null;
  const out = ring.map(([lng = 0, lat = 0]) => {
    if (previous !== null) {
      const step = lng + shift - previous;
      if (step > 180) shift -= 360;
      else if (step < -180) shift += 360;
    }
    previous = lng + shift;
    return [lng + shift, lat];
  });
  // Keep each shape near the main copy of the world
  const mean = out.reduce((sum, p) => sum + p[0]!, 0) / (out.length || 1);
  const move = mean > 180 ? -360 : mean < -180 ? 360 : 0;
  return move ? out.map(([lng, lat]) => [lng! + move, lat!]) : out;
}

/** A ring that goes all the way round the world (like one round a pole) cannot be drawn flat. */
function circlesTheWorld(ring: Position[]) {
  const first = ring[0];
  const last = ring[ring.length - 1];
  return !!first && !!last && Math.abs(first[0]! - last[0]!) > 180;
}

function fixGeometry(geometry: Geometry): Geometry | null {
  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates.map(unwrapRing);
    if (rings[0] && circlesTheWorld(rings[0])) return null;
    return { ...geometry, coordinates: rings.filter((r) => !circlesTheWorld(r)) };
  }
  if (geometry.type === 'MultiPolygon') {
    const polygons = geometry.coordinates
      .map((polygon) => polygon.map(unwrapRing))
      .filter((polygon) => polygon[0] && !circlesTheWorld(polygon[0]))
      .map((polygon) => polygon.filter((r) => !circlesTheWorld(r)));
    return polygons.length ? { ...geometry, coordinates: polygons } : null;
  }
  return geometry;
}

/** Country shapes ready for a flat (Web Mercator) map. */
export function flatWorldShapes(shapes: FeatureCollection): FeatureCollection {
  const features: Feature[] = [];
  for (const f of shapes.features) {
    if (String(f.id ?? '') === ANTARCTICA || !f.geometry) continue;
    const geometry = fixGeometry(f.geometry);
    if (geometry) features.push({ ...f, geometry });
  }
  return { ...shapes, features };
}
