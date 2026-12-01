import { z } from 'zod';
import { distanceMeters, ROUTE_PROFILES, type DirectionsInput, type RouteResponse } from '@tt/shared';
import { DAY, TtlCache } from '../lib/cache';
import { fetchJson } from '../lib/fetchJson';
import { env } from '../config/env';

/**
 * Routes between stops. With an OpenRouteService key (free, 2,000 routes a day) they follow
 * real streets and paths. Without one, or if the service fails, the app falls back to
 * straight lines with estimated times, marked "approximate".
 */

const ORS_PROFILE = { walk: 'foot-walking', cycle: 'cycling-regular', drive: 'driving-car' } as const;

const orsSchema = z.object({
  features: z
    .array(
      z.object({
        geometry: z.object({ coordinates: z.array(z.tuple([z.number(), z.number()]).rest(z.number())) }),
        properties: z.object({
          summary: z.object({ distance: z.number().default(0), duration: z.number().default(0) }),
          segments: z
            .array(z.object({ distance: z.number().default(0), duration: z.number().default(0) }))
            .default([]),
        }),
      }),
    )
    .min(1),
});

/** Roads are rarely straight: real routes are about this much longer than a straight line. */
const DETOUR = 1.3;

export function straightLineRoute({ profile, points }: DirectionsInput): RouteResponse {
  const speed = (ROUTE_PROFILES.find((p) => p.id === profile)?.kmh ?? 5) / 3.6; // metres per second
  const legs = points.slice(1).map((to, i) => {
    const distance = Math.round(distanceMeters(points[i]!, to) * DETOUR);
    return { distance, duration: Math.round(distance / speed) };
  });
  return {
    profile,
    approximate: true,
    distance: legs.reduce((sum, l) => sum + l.distance, 0),
    duration: legs.reduce((sum, l) => sum + l.duration, 0),
    line: points.map((p) => [p.lat, p.lng]),
    legs,
  };
}

const cache = new TtlCache<RouteResponse>(1000);

export async function route(input: DirectionsInput): Promise<RouteResponse> {
  // Tests never call the real service, even if a key is in server/.env
  if (!env.ORS_API_KEY || env.isTest) return straightLineRoute(input);

  const key = `${input.profile}:${input.points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(';')}`;
  try {
    return await cache.getOrLoad(key, DAY, async () => {
      const json = await fetchJson(
        `https://api.openrouteservice.org/v2/directions/${ORS_PROFILE[input.profile]}/geojson`,
        {
          service: 'The routing service',
          method: 'POST',
          headers: { authorization: env.ORS_API_KEY!, 'content-type': 'application/json' },
          body: JSON.stringify({ coordinates: input.points.map((p) => [p.lng, p.lat]) }),
          timeoutMs: 15_000,
        },
      );
      const feature = orsSchema.parse(json).features[0]!;
      const { summary, segments } = feature.properties;
      return {
        profile: input.profile,
        approximate: false,
        distance: Math.round(summary.distance),
        duration: Math.round(summary.duration),
        line: feature.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]),
        legs: segments.map((s) => ({ distance: Math.round(s.distance), duration: Math.round(s.duration) })),
      };
    });
  } catch {
    // Out of quota, too far apart, or the service is down: the estimate is still useful
    return straightLineRoute(input);
  }
}
