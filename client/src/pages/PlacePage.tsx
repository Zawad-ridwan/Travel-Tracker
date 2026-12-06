import { useMemo, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  CloudSun,
  Compass,
  ExternalLink,
  Map as MapIcon,
  Plus,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { EXPERIENCE_GROUPS, type DestinationResponse, type ExperienceGroup } from '@tt/shared';
import { Photo } from '@/components/Photo';
import { Badge, Button, buttonVariants, Card, CardContent, EmptyState, Skeleton } from '@/components/ui';
import { LazyMapView } from '@/features/map/lazy';
import { AddToTripModal, type PlanDraft } from '@/features/places/AddToTripModal';
import { OsmPlaceRow, SightCard } from '@/features/places/PlaceCards';
import { SaveButton } from '@/features/places/SaveButton';
import { useDestination, useExperiences } from '@/features/places/usePlaces';
import { useNow } from '@/features/places/useNow';
import { WeatherCard } from '@/features/places/WeatherCard';
import { TripFormModal, type TripPrefill } from '@/features/trips/TripFormModal';
import { useAuth } from '@/features/auth/useAuth';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { countryFlag, offsetFrom, timeIn } from '@/lib/format';

const TABS = ['guide', 'local', 'weather', 'map'] as const;
type Tab = (typeof TABS)[number];

const TAB_META: Record<Tab, { label: string; icon: LucideIcon }> = {
  guide: { label: 'Guide', icon: BookOpen },
  local: { label: 'Local experiences', icon: UtensilsCrossed },
  weather: { label: 'Weather', icon: CloudSun },
  map: { label: 'Map', icon: MapIcon },
};

/** A destination: its story, sights, local experiences, weather and map. */
export default function PlacePage() {
  const { placeId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, isPending, error } = useDestination(placeId);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [planning, setPlanning] = useState(false);
  const { isLoggedIn } = useAuth();

  const tabParam = params.get('tab');
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : 'guide';
  const selectTab = (next: Tab) =>
    setParams(
      (p) => {
        if (next === 'guide') p.delete('tab');
        else p.set('tab', next);
        return p;
      },
      { replace: true },
    );

  // The same object every render, so the trip form doesn't reset while open
  const prefill = useMemo<TripPrefill | undefined>(
    () =>
      data && {
        destination: data.place.name,
        countryCode: data.place.countryCode,
        lat: data.place.lat,
        lng: data.place.lng,
        timezone: data.place.timezone,
      },
    [data],
  );

  if (isPending) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading destination">
        <Skeleton className="h-80 w-full rounded-[2rem]" />
        <Skeleton className="h-10 w-96" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (error || !data) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <EmptyState
        icon={<Compass />}
        title={missing ? 'We could not find that place' : 'Could not load this guide'}
        description={missing ? 'Try searching for it on Explore.' : error?.message}
        action={
          <Link to="/" className={buttonVariants()}>
            Back to Explore
          </Link>
        }
      />
    );
  }

  const { place } = data;

  return (
    <div className="flex flex-col gap-6">
      <Link to="/" className="inline-flex items-center gap-2 self-start text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Explore
      </Link>

      <Hero
        data={data}
        onPlan={() => setPlanning(true)}
        saveButton={
          <SaveButton
            place={{
              name: place.name,
              kind: 'city',
              lat: place.lat,
              lng: place.lng,
              countryCode: place.countryCode,
              ref: place.id,
              link: `/places/${place.id}`,
            }}
          />
        }
      />

      <div role="tablist" aria-label="Destination sections" className="-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex gap-1 rounded-full border border-line bg-surface p-1 shadow-soft">
          {TABS.map((id) => {
            const { label, icon: Icon } = TAB_META[id];
            const selected = id === tab;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={selected}
                aria-controls={`panel-${id}`}
                onClick={() => selectTab(id)}
                className={cn(
                  'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors',
                  selected ? 'bg-ink text-bg' : 'text-muted hover:text-ink',
                )}
              >
                <Icon className="size-4" /> {label}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'guide' && <GuideTab data={data} onAdd={setDraft} />}
        {tab === 'local' && <LocalTab placeId={place.id} countryCode={place.countryCode} onAdd={setDraft} />}
        {tab === 'weather' && <WeatherCard lat={place.lat} lng={place.lng} />}
        {tab === 'map' && (
          <LazyMapView
            className="h-[60vh] min-h-96"
            markers={[
              { id: 'centre', lat: place.lat, lng: place.lng, tone: 'primary', label: '★', title: place.name },
              ...data.sights.map((s, i) => ({
                id: s.id,
                lat: s.lat,
                lng: s.lng,
                tone: 'accent' as const,
                label: String(i + 1),
                title: s.title,
                popup: (
                  <div className="flex flex-col gap-2 font-sans">
                    <strong className="text-base">{s.title}</strong>
                    {s.description && <span className="text-muted">{s.description}</span>}
                    <button
                      type="button"
                      className="tt-popup-btn"
                      onClick={() => setDraft({ title: s.title, lat: s.lat, lng: s.lng, notes: s.description })}
                    >
                      <Plus className="size-4" /> Add to trip
                    </button>
                  </div>
                ),
              })),
            ]}
          />
        )}
      </div>

      <AddToTripModal draft={draft} onClose={() => setDraft(null)} />
      {isLoggedIn && <TripFormModal open={planning} onOpenChange={setPlanning} prefill={prefill} />}
    </div>
  );
}

function Hero({ data, onPlan, saveButton }: { data: DestinationResponse; onPlan: () => void; saveButton: ReactNode }) {
  const { place, summary } = data;
  const now = useNow();
  const { isLoggedIn } = useAuth();
  const local = place.timezone ? timeIn(place.timezone, now) : '';

  return (
    <header className="relative overflow-hidden rounded-[2rem] bg-ink text-white shadow-lift">
      {summary?.image ? (
        <Photo src={summary.image} alt="" className="absolute inset-0 size-full" />
      ) : (
        <div className="absolute inset-0 bg-linear-to-br from-[#155e63] via-[#1f7a73] to-[#e0763f]" aria-hidden />
      )}
      <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-black/5" aria-hidden />
      <div className="relative flex min-h-80 flex-col justify-end gap-4 p-6 sm:p-8">
        <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.2em] text-white/85">
          <span className="text-xl tracking-normal" aria-hidden>
            {countryFlag(place.countryCode)}
          </span>
          {[place.region, place.country].filter((v) => v && v !== place.name).join(', ')}
        </p>
        <h1 className="text-5xl font-semibold text-white sm:text-6xl">{place.name}</h1>
        {local && (
          <p className="inline-flex items-center gap-2 self-start rounded-full bg-white/15 px-3 py-1 text-sm font-semibold backdrop-blur-sm">
            <Clock className="size-4" /> {local} local time · {offsetFrom(place.timezone!, now)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {isLoggedIn ? (
            <Button onClick={onPlan}>
              <Plus /> Plan a trip here
            </Button>
          ) : (
            <Link to="/signup" className={buttonVariants()}>
              <Plus /> Plan a trip here
            </Link>
          )}
          {saveButton}
        </div>
      </div>
    </header>
  );
}

function GuideTab({ data, onAdd }: { data: DestinationResponse; onAdd: (d: PlanDraft) => void }) {
  const { summary, sights, place } = data;
  const sourceName = summary?.source === 'wikivoyage' ? 'Wikivoyage' : 'Wikipedia';
  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardContent className="flex flex-col gap-4">
          {summary ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-semibold">About {place.name}</h2>
                <Badge tone="neutral">From {sourceName}</Badge>
              </div>
              <p className="max-w-3xl whitespace-pre-line text-lg leading-relaxed">{summary.extract}</p>
              <a
                href={summary.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 self-start font-semibold text-primary hover:underline"
              >
                Read the full guide on {sourceName} <ExternalLink className="size-4" />
              </a>
              <p className="text-xs text-muted">
                Text from {sourceName}, shared under{' '}
                <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">
                  CC BY-SA 4.0
                </a>
                .
              </p>
            </>
          ) : (
            <p className="text-muted">There is no guide for {place.name} yet. Sights and local places are below.</p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="sights-title">
        <h2 id="sights-title" className="mb-4 text-2xl font-semibold">
          Things to see nearby
        </h2>
        {sights.length === 0 ? (
          <p className="text-muted">No sights found within 10 km.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {sights.map((sight) => (
              <li key={sight.id}>
                <SightCard sight={sight} onAdd={onAdd} countryCode={place.countryCode} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function LocalTab({ placeId, countryCode, onAdd }: { placeId: string; countryCode: string | null; onAdd: (d: PlanDraft) => void }) {
  const [group, setGroup] = useState<ExperienceGroup>('food');
  const { data, isPending, error, refetch, isFetching } = useExperiences(placeId, group);
  const label = EXPERIENCE_GROUPS.find((g) => g.id === group)?.label ?? '';

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Kind of place" className="flex flex-wrap gap-2">
        {EXPERIENCE_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={g.id === group}
            onClick={() => setGroup(g.id)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold',
              g.id === group ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface text-muted hover:text-ink',
            )}
          >
            {g.label}
          </button>
        ))}
      </div>

      {isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label={`Loading ${label.toLowerCase()}`}>
          <p className="text-sm text-muted">Asking OpenStreetMap for {label.toLowerCase()} nearby…</p>
          <ul className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <li key={i}>
                <Skeleton className="h-24 w-full rounded-2xl" />
              </li>
            ))}
          </ul>
        </div>
      ) : error || !data ? (
        <EmptyState
          icon={<UtensilsCrossed />}
          title="The map data servers are busy"
          description={`${error?.message ?? ''} The other tabs may still work.`.trim()}
          action={
            <Button loading={isFetching} onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : data.places.length > 0 ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.places.map((p) => (
            <OsmPlaceRow key={p.id} place={p} onAdd={onAdd} countryCode={countryCode} />
          ))}
        </ul>
      ) : (
        <p className="text-muted">Nothing listed here yet. OpenStreetMap is built by volunteers, so some places are missing.</p>
      )}
      <p className="text-xs text-muted">
        Places from{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
          © OpenStreetMap contributors
        </a>
        .
      </p>
    </div>
  );
}
