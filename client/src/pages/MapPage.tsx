import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Heart, LocateFixed, MapPin, Plane, Plus, Stamp as StampIcon, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  countryName,
  NEARBY_CATEGORIES,
  WORLD_COUNTRY_COUNT,
  type NearbyCategory,
} from '@tt/shared';
import { PageHeader } from '@/components/PageHeader';
import { Badge, Button, buttonVariants, Card, CardContent, ProgressRing } from '@/components/ui';
import { useAuth } from '@/features/auth/useAuth';
import { LazyWorldMap } from '@/features/map/lazy';
import type { MapMarker } from '@/features/map/MapView';
import { AddToTripModal, type PlanDraft } from '@/features/places/AddToTripModal';
import { useMapLayers, useNearby, useSetCountry, useToggleSaved } from '@/features/places/usePlaces';
import { cn } from '@/lib/cn';
import { countryFlag, formatDateRange, formatDay, formatDistance } from '@/lib/format';

type LayerId = 'countries' | 'trips' | 'plans' | 'saved' | 'checkins';

const LAYERS: { id: LayerId; label: string }[] = [
  { id: 'countries', label: 'Countries' },
  { id: 'trips', label: 'Trips' },
  { id: 'plans', label: 'Plans' },
  { id: 'saved', label: 'Wishlist' },
  { id: 'checkins', label: 'Check-ins' },
];

const NEARBY_EMOJI: Record<NearbyCategory, string> = {
  cafe: '☕',
  food: '🍜',
  atm: '🏧',
  pharmacy: '💊',
  toilets: '🚻',
  hospital: '🏥',
  supermarket: '🛒',
  transit: '🚉',
};

/** The Map tab: scratch map, trips, plans, wishlist and essentials near you. */
export default function MapPage() {
  const { user, isLoggedIn } = useAuth();
  const { data: layers } = useMapLayers();
  const setCountry = useSetCountry();
  const { remove } = useToggleSaved();

  const [shown, setShown] = useState<Set<LayerId>>(new Set(['countries', 'trips', 'plans', 'saved', 'checkins']));
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [you, setYou] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [category, setCategory] = useState<NearbyCategory>('cafe');
  const nearby = useNearby(you, category);

  const toggle = (id: LayerId) =>
    setShown((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Trip countries count as visited automatically
  const visited = useMemo(
    () => new Set([...(user?.visitedCountries ?? []), ...(layers?.countries.fromTrips ?? [])]),
    [user?.visitedCountries, layers?.countries.fromTrips],
  );
  const wishlist = useMemo(() => new Set(user?.wishlistCountries ?? []), [user?.wishlistCountries]);
  const share = Math.round((visited.size / WORLD_COUNTRY_COUNT) * 100);

  const locate = () => {
    if (!('geolocation' in navigator)) {
      toast.error('This browser cannot share your location');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setYou({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? 'Location is blocked. Allow it in your browser settings to see places near you.'
            : 'Could not find your location. Try again outdoors or on Wi-Fi.',
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };

  const markers: MapMarker[] = [];
  if (layers && shown.has('trips')) {
    for (const t of layers.trips) {
      markers.push({
        id: `trip-${t.id}`,
        lat: t.lat,
        lng: t.lng,
        tone: 'primary',
        label: '✈',
        title: t.title,
        popup: (
          <div className="flex flex-col gap-1 font-sans">
            <strong className="text-base">{t.title}</strong>
            <span className="text-muted">{formatDateRange(t.startDate, t.endDate)}</span>
            <Link to={`/trips/${t.id}`} className="font-semibold text-primary">
              Open trip →
            </Link>
          </div>
        ),
      });
    }
  }
  if (layers && shown.has('plans')) {
    for (const p of layers.plans) {
      markers.push({
        id: `plan-${p.id}`,
        lat: p.lat,
        lng: p.lng,
        tone: 'accent',
        title: p.title,
        popup: (
          <div className="flex flex-col gap-1 font-sans">
            <strong className="text-base">{p.title}</strong>
            <span className="text-muted">{p.tripTitle}</span>
            <Link to={`/trips/${p.tripId}`} className="font-semibold text-primary">
              Open trip →
            </Link>
          </div>
        ),
      });
    }
  }
  if (layers && shown.has('saved')) {
    for (const s of layers.saved) {
      markers.push({
        id: `saved-${s.id}`,
        lat: s.lat,
        lng: s.lng,
        tone: 'sun',
        label: '♥',
        title: s.name,
        popup: (
          <div className="flex flex-col gap-2 font-sans">
            <strong className="text-base">{s.name}</strong>
            {s.link && (
              <Link to={s.link} className="font-semibold text-primary">
                Open guide →
              </Link>
            )}
            <button type="button" className="tt-popup-btn" onClick={() => setDraft({ title: s.name, lat: s.lat, lng: s.lng })}>
              <Plus className="size-4" /> Add to trip
            </button>
          </div>
        ),
      });
    }
  }
  if (layers && shown.has('checkins')) {
    for (const c of layers.checkIns) {
      markers.push({
        id: `checkin-${c.id}`,
        lat: c.lat,
        lng: c.lng,
        tone: 'accent',
        label: '📍',
        title: c.placeName,
        popup: (
          <div className="flex flex-col gap-1 font-sans">
            <strong className="text-base">{c.placeName}</strong>
            <span className="text-muted">{formatDay(c.localDate)}</span>
            <Link to="/journeys" className="font-semibold text-primary">
              My journeys →
            </Link>
          </div>
        ),
      });
    }
  }
  // Journey lines: each trip's check-ins in order
  const byTrip = new Map<string, [number, number][]>();
  if (layers && shown.has('checkins')) {
    for (const c of layers.checkIns) {
      if (c.tripId) byTrip.set(c.tripId, [...(byTrip.get(c.tripId) ?? []), [c.lat, c.lng]]);
    }
  }
  const journeyLines = [...byTrip.entries()].map(([id, points]) => ({ id, points, tone: 'accent' as const }));

  for (const p of you ? (nearby.data ?? []) : []) {
    markers.push({
      id: `near-${p.id}`,
      lat: p.lat,
      lng: p.lng,
      tone: 'ink',
      label: NEARBY_EMOJI[category],
      title: p.name,
      popup: (
        <div className="flex flex-col gap-1 font-sans">
          <strong className="text-base">{p.name}</strong>
          <span className="text-muted">
            {p.type} · {formatDistance(p.distance)}
          </span>
          {p.openingHours && <span className="text-muted">{p.openingHours}</span>}
        </div>
      ),
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="Map"
        title="Your world, mapped"
        description="Tap a country to mark where you have been. Your trips, plans and wishlist show up here too."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-3">
          {/* Layer chips scroll sideways on small screens, so "Near me" always stays on the same row */}
          <div className="flex items-center gap-2">
            <div
              className="-my-1 flex min-w-0 flex-1 gap-2 overflow-x-auto py-1 [scrollbar-width:none]"
              role="group"
              aria-label="Map layers"
            >
              {LAYERS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={shown.has(id)}
                  onClick={() => toggle(id)}
                  className={cn(
                    'h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition-colors',
                    shown.has(id) ? 'border-ink bg-ink text-bg' : 'border-line bg-surface text-muted hover:text-ink',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button size="sm" variant="secondary" className="shrink-0" loading={locating} onClick={locate}>
              {!locating && <LocateFixed />} Near me
            </Button>
          </div>

          <LazyWorldMap
            className="h-[65vh] min-h-[420px]"
            markers={markers}
            lines={journeyLines}
            you={you}
            scratch={
              shown.has('countries')
                ? {
                    visited,
                    wishlist,
                    onMark: isLoggedIn ? (code, status) => setCountry.mutate({ code, status }) : undefined,
                  }
                : undefined
            }
          />
          <p className="text-xs text-muted">
            Country shapes: Natural Earth. Places: © OpenStreetMap contributors.
          </p>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex items-center gap-4">
              <ProgressRing value={share} label="Share of the world visited" tone="accent" size={84} stroke={9}>
                <span className="font-display text-xl font-bold">{share}%</span>
              </ProgressRing>
              <div>
                <Badge tone="accent">
                  <StampIcon /> Passport
                </Badge>
                <p className="mt-1 text-2xl font-semibold">
                  {visited.size} <span className="text-base text-muted">of {WORLD_COUNTRY_COUNT}</span>
                </p>
                <p className="text-sm text-muted">countries visited</p>
              </div>
            </CardContent>
          </Card>

          {!isLoggedIn && (
            <Card className="border-primary/30 bg-primary-soft/40">
              <CardContent className="flex flex-col gap-3">
                <p className="font-semibold">Log in to mark countries, see your trips and keep a wishlist.</p>
                <Link to="/login?next=%2Fmap" className={cn(buttonVariants({ size: 'sm' }), 'self-start')}>
                  Log in
                </Link>
              </CardContent>
            </Card>
          )}

          {you && (
            <Card>
              <CardContent className="flex flex-col gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <MapPin className="size-5 text-primary" /> Near you
                </h2>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="What to find">
                  {NEARBY_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={c.id === category}
                      onClick={() => setCategory(c.id)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-semibold',
                        c.id === category ? 'border-primary bg-primary-soft text-primary' : 'border-line text-muted hover:text-ink',
                      )}
                    >
                      {NEARBY_EMOJI[c.id]} {c.label}
                    </button>
                  ))}
                </div>
                {nearby.isPending ? (
                  <p className="text-sm text-muted">Looking around…</p>
                ) : nearby.error ? (
                  <p className="text-sm text-danger">{nearby.error.message}</p>
                ) : nearby.data && nearby.data.length > 0 ? (
                  <ul className="flex max-h-72 flex-col divide-y divide-line overflow-y-auto">
                    {nearby.data.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{p.name}</span>
                          <span className="text-xs text-muted">
                            {p.type} · {formatDistance(p.distance)}
                          </span>
                        </span>
                        <a
                          className="text-xs font-semibold text-primary"
                          href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Go
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">Nothing found within about a kilometre.</p>
                )}
              </CardContent>
            </Card>
          )}

          {isLoggedIn && layers && (
            <Card>
              <CardContent className="flex flex-col gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Heart className="size-5 text-primary" /> Wishlist
                </h2>
                {layers.saved.length === 0 && wishlist.size === 0 ? (
                  <p className="text-sm text-muted">
                    Tap ♥ on a place in Explore, or mark a country as “I want to go”.
                  </p>
                ) : (
                  <>
                    {wishlist.size > 0 && (
                      <p className="flex flex-wrap gap-1.5">
                        {[...wishlist].map((code) => (
                          <Badge key={code} tone="outline">
                            {countryFlag(code)} {countryName(code) ?? code}
                          </Badge>
                        ))}
                      </p>
                    )}
                    <ul className="flex max-h-80 flex-col divide-y divide-line overflow-y-auto">
                      {layers.saved.map((s) => (
                        <li key={s.id} className="flex items-center gap-2 py-2">
                          <span className="min-w-0 flex-1">
                            {s.link ? (
                              <Link to={s.link} className="block truncate font-semibold hover:underline">
                                {s.name}
                              </Link>
                            ) : (
                              <span className="block truncate font-semibold">{s.name}</span>
                            )}
                            <span className="text-xs text-muted">
                              {countryFlag(s.countryCode)} {s.kind === 'city' ? 'Destination' : 'Place'}
                            </span>
                          </span>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Add ${s.name} to a trip`}
                            onClick={() => setDraft({ title: s.name, lat: s.lat, lng: s.lng })}
                          >
                            <Plane />
                          </Button>
                          <Button size="icon-sm" variant="ghost" aria-label={`Remove ${s.name}`} onClick={() => remove.mutate(s)}>
                            <Trash2 />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>

      <AddToTripModal draft={draft} onClose={() => setDraft(null)} />
    </>
  );
}
