import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Footprints, Bike, Car, TrainFront, TriangleAlert } from 'lucide-react';
import type { RouteProfile, TripItem } from '@tt/shared';
import { ChipGroup } from '@/components/forms/ChipGroup';
import { Modal, Skeleton } from '@/components/ui';
import { LazyMapView } from '@/features/map/lazy';
import { api } from '@/lib/api';
import { formatDistance, formatDuration } from '@/lib/format';

const PROFILE_OPTIONS = [
  { id: 'walk', label: 'Walk', icon: Footprints },
  { id: 'cycle', label: 'Cycle', icon: Bike },
  { id: 'drive', label: 'Drive', icon: Car },
] as const;

const GOOGLE_MODE: Record<RouteProfile | 'transit', string> = {
  walk: 'walking',
  cycle: 'bicycling',
  drive: 'driving',
  transit: 'transit',
};

type Stop = TripItem & { lat: number; lng: number };

/** The same route in Google Maps (for turn-by-turn directions and public transport). */
function googleMapsLink(stops: { lat: number; lng: number }[], mode: RouteProfile | 'transit'): string | null {
  // A route needs a start and an end
  if (stops.length < 2) return null;
  const at = (s: { lat: number; lng: number }) => `${s.lat},${s.lng}`;
  const params = new URLSearchParams({
    api: '1',
    origin: at(stops[0]!),
    destination: at(stops[stops.length - 1]!),
    travelmode: GOOGLE_MODE[mode],
  });
  // Google ignores waypoints for transit
  if (stops.length > 2 && mode !== 'transit') params.set('waypoints', stops.slice(1, -1).map(at).join('|'));
  return `https://www.google.com/maps/dir/?${params}`;
}

interface RouteModalProps {
  /** e.g. "Day 2 · Mon, 3 Nov" */
  title: string | null;
  stops: Stop[];
  onClose: () => void;
}

/** A day's plans in order on a map, with distances and times between them. */
export function RouteModal({ title, stops, onClose }: RouteModalProps) {
  const [profile, setProfile] = useState<RouteProfile>('walk');
  const points = stops.map((s) => ({ lat: s.lat, lng: s.lng }));
  const key = points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(';');

  const route = useQuery({
    queryKey: ['route', profile, key],
    queryFn: () => api.directions({ profile, points }),
    enabled: title !== null && points.length >= 2,
    staleTime: Infinity,
  });
  const data = route.data;
  const directions = googleMapsLink(points, profile);
  const transit = googleMapsLink(points, 'transit');

  return (
    <Modal open={title !== null} onOpenChange={(open) => !open && onClose()} title={title ?? 'Route'} className="max-w-3xl">
      <div className="flex flex-col gap-4">
        <ChipGroup label="How you get around" hideLabel options={PROFILE_OPTIONS} value={profile} onChange={setProfile} />

        <LazyMapView
          className="h-80 sm:h-96"
          line={data?.line ?? points.map((p) => [p.lat, p.lng] as [number, number])}
          dashed={data?.approximate ?? true}
          markers={stops.map((s, i) => ({ id: s.id, lat: s.lat, lng: s.lng, label: String(i + 1), title: s.title }))}
        />

        {points.length < 2 ? null : route.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : route.error ? (
          <p className="text-danger">{route.error.message}</p>
        ) : (
          data && (
            <>
              <p className="flex flex-wrap items-baseline gap-x-3 font-semibold">
                <span className="font-display text-2xl">{formatDistance(data.distance)}</span>
                <span className="text-muted">about {formatDuration(data.duration)} in total</span>
              </p>
              {data.approximate && (
                <p className="flex items-start gap-2 rounded-2xl bg-sun-soft/60 p-3 text-sm">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun" />
                  Estimated from straight-line distances. Open Google Maps for exact directions.
                </p>
              )}
              <ol className="flex flex-col gap-2">
                {stops.map((s, i) => {
                  const leg = data.legs[i];
                  return (
                    <li key={s.id} className="flex flex-col">
                      <span className="flex items-center gap-3 font-semibold">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-fg">
                          {i + 1}
                        </span>
                        {s.title}
                        {s.time && <span className="text-sm font-normal text-muted">{s.time}</span>}
                      </span>
                      {leg && (
                        <span className="ml-3.5 border-l-2 border-dashed border-line py-1.5 pl-6 text-sm text-muted">
                          {formatDistance(leg.distance)} · {formatDuration(leg.duration)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          )
        )}

        {directions && transit ? (
          <div className="flex flex-wrap gap-2">
            <a href={directions} target="_blank" rel="noreferrer" className="tt-popup-btn">
              <ExternalLink className="size-4" /> Directions in Google Maps
            </a>
            <a href={transit} target="_blank" rel="noreferrer" className="tt-popup-btn">
              <TrainFront className="size-4" /> Public transport
            </a>
          </div>
        ) : (
          <p className="text-sm text-muted">Add at least two plans with a place to see a route.</p>
        )}
      </div>
    </Modal>
  );
}
