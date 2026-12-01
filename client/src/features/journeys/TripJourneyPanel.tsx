import { MapPin } from 'lucide-react';
import type { Trip } from '@tt/shared';
import { Button, EmptyState, Skeleton } from '@/components/ui';
import { LazyMapView } from '@/features/map/lazy';
import { formatDay } from '@/lib/format';
import { CheckInCard } from './CheckInCard';
import { useCheckIn } from './checkInContext';
import { useCheckIns } from './useJourneys';

/** A trip's check-ins: the route so far and each stop. */
export function TripJourneyPanel({ trip }: { trip: Trip }) {
  const checkIn = useCheckIn();
  const { data: checkIns, isPending } = useCheckIns(trip.id);

  if (isPending) return <Skeleton className="h-72 w-full rounded-3xl" />;
  if (!checkIns || checkIns.length === 0) {
    return (
      <EmptyState
        icon={<MapPin />}
        title="No check-ins on this trip yet"
        description="Check in at each stop to draw your route, collect stamps and fill the trip recap."
        action={
          <Button onClick={() => checkIn({ tripId: trip.id })}>
            <MapPin /> Check in
          </Button>
        }
      />
    );
  }

  const ordered = [...checkIns].reverse();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button onClick={() => checkIn({ tripId: trip.id })}>
          <MapPin /> Check in
        </Button>
      </div>
      <LazyMapView
        className="h-80"
        lines={[{ id: trip.id, points: ordered.map((c) => [c.lat, c.lng] as [number, number]) }]}
        markers={ordered.map((c, i) => ({
          id: c.id,
          lat: c.lat,
          lng: c.lng,
          label: String(i + 1),
          tone: 'accent' as const,
          title: c.placeName,
        }))}
      />
      <ol className="flex flex-col gap-3">
        {checkIns.map((c) => (
          <li key={c.id}>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.15em] text-muted">{formatDay(c.localDate)}</p>
            <CheckInCard checkIn={c} />
          </li>
        ))}
      </ol>
    </div>
  );
}
