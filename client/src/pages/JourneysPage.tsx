import { useMemo } from 'react';
import { Link } from 'react-router';
import { Footprints, Leaf, MapPin } from 'lucide-react';
import type { CheckIn } from '@tt/shared';
import { PageHeader } from '@/components/PageHeader';
import { Button, buttonVariants, Card, CardContent, EmptyState, Skeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/useAuth';
import { CheckInCard } from '@/features/journeys/CheckInCard';
import { useCheckIn } from '@/features/journeys/checkInContext';
import { StatsStrip } from '@/features/journeys/StatsStrip';
import { useCheckIns, useProgress } from '@/features/journeys/useJourneys';
import { LazyMapView } from '@/features/map/lazy';
import { useTripList } from '@/features/trips/useTrips';
import { formatDay } from '@/lib/format';

/** My Journeys: every check-in on a map and in a timeline, with the big numbers. */
export default function JourneysPage() {
  const { isLoggedIn, isLoading } = useAuth();
  const checkIn = useCheckIn();
  const { data: checkIns, isPending } = useCheckIns();
  const { data: progress } = useProgress();
  const { data: trips } = useTripList();
  const tripTitle = useMemo(() => new Map((trips ?? []).map((t) => [t.id, t.title])), [trips]);

  // One line per trip, in the order the check-ins happened
  const lines = useMemo(() => {
    const byTrip = new Map<string, [number, number][]>();
    for (const c of [...(checkIns ?? [])].reverse()) {
      if (!c.tripId) continue;
      byTrip.set(c.tripId, [...(byTrip.get(c.tripId) ?? []), [c.lat, c.lng]]);
    }
    return [...byTrip.entries()].map(([id, points]) => ({ id, points }));
  }, [checkIns]);

  // The timeline, a day at a time (newest first)
  const days = useMemo(() => {
    const groups = new Map<string, CheckIn[]>();
    for (const c of checkIns ?? []) groups.set(c.localDate, [...(groups.get(c.localDate) ?? []), c]);
    return [...groups.entries()];
  }, [checkIns]);

  if (!isLoading && !isLoggedIn) {
    return (
      <>
        <PageHeader eyebrow="Journeys" title="Every step, remembered" />
        <EmptyState
          icon={<Footprints />}
          title="Log in to start your journeys"
          description="Check in wherever you go to collect passport stamps, earn badges and see your route on a map."
          action={
            <Link to="/login?next=%2Fjourneys" className={buttonVariants()}>
              Log in
            </Link>
          }
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Journeys"
        title="Every step, remembered"
        description="Check in wherever you are. Your route, photos and stamps build up as you travel."
        actions={
          <Button size="lg" onClick={() => checkIn()}>
            <MapPin /> Check in
          </Button>
        }
      />

      <StatsStrip stats={progress?.stats} />

      {progress && progress.stats.km > 0 && (
        <Card>
          <CardContent className="flex items-center gap-4 py-4">
            <Leaf className="size-6 shrink-0 text-success" />
            <p>
              <strong>{progress.stats.greenArrivals}</strong> green arrivals (on foot, by bike or public transport) ·
              about <strong>{progress.stats.co2Kg.toLocaleString()} kg</strong> CO₂ from travelling between check-ins.
            </p>
          </CardContent>
        </Card>
      )}

      {isPending ? (
        <Skeleton className="h-96 w-full rounded-3xl" />
      ) : !checkIns || checkIns.length === 0 ? (
        <EmptyState
          icon={<MapPin />}
          title="No check-ins yet"
          description="Your first check-in earns a stamp, XP and the “Arrived” badge."
          action={
            <Button onClick={() => checkIn()}>
              <MapPin /> Check in now
            </Button>
          }
        />
      ) : (
        <>
          <LazyMapView
            className="h-[50vh] min-h-80"
            lines={lines}
            markers={checkIns.map((c) => ({
              id: c.id,
              lat: c.lat,
              lng: c.lng,
              tone: c.tripId ? ('accent' as const) : ('sun' as const),
              title: c.placeName,
              popup: (
                <div className="flex flex-col gap-1 font-sans">
                  <strong className="text-base">{c.placeName}</strong>
                  <span className="text-muted">
                    {formatDay(c.localDate)} · {c.localTime}
                  </span>
                </div>
              ),
            }))}
          />

          <section aria-labelledby="timeline-title" className="flex flex-col gap-6">
            <h2 id="timeline-title" className="text-3xl font-semibold">
              Timeline
            </h2>
            {days.map(([date, list]) => (
              <div key={date} className="grid gap-3 sm:grid-cols-[9rem_1fr]">
                <p className="pt-3 text-sm font-bold uppercase tracking-[0.15em] text-muted">{formatDay(date)}</p>
                <ol className="flex flex-col gap-3 border-l-2 border-dashed border-line pl-4 sm:pl-6">
                  {list.map((c) => (
                    <li key={c.id}>
                      <CheckInCard checkIn={c} tripTitle={c.tripId ? tripTitle.get(c.tripId) : undefined} />
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
