import { Clock, ExternalLink, Globe, MapPin, Plus } from 'lucide-react';
import type { OsmPlace, Sight } from '@tt/shared';
import { Photo } from '@/components/Photo';
import { Button, Card } from '@/components/ui';
import { formatDistance } from '@/lib/format';
import type { PlanDraft } from './AddToTripModal';
import { SaveButton } from './SaveButton';

interface CardActions {
  onAdd: (draft: PlanDraft) => void;
  countryCode: string | null;
}

/** A sight from Wikipedia: photo, a line about it, and "Add to trip". */
export function SightCard({ sight, onAdd, countryCode }: { sight: Sight } & CardActions) {
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] bg-surface-2">
        {sight.image ? (
          <Photo src={sight.image} alt={sight.title} className="size-full" />
        ) : (
          <div className="grid size-full place-items-center bg-linear-to-br from-primary-soft via-sun-soft to-accent-soft text-4xl" aria-hidden>
            🏛️
          </div>
        )}
        <SaveButton
          iconOnly
          className="absolute right-3 top-3"
          place={{ name: sight.title, kind: 'sight', lat: sight.lat, lng: sight.lng, countryCode, ref: sight.id }}
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-lg font-semibold leading-snug">{sight.title}</h3>
        <p className="text-sm text-muted">
          {[sight.description, formatDistance(sight.distance)].filter(Boolean).join(' · ')}
        </p>
        {sight.extract && <p className="line-clamp-3 text-sm">{sight.extract}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <Button
            size="sm"
            onClick={() =>
              onAdd({ title: sight.title, lat: sight.lat, lng: sight.lng, kind: 'place', notes: sight.description })
            }
          >
            <Plus /> Add to trip
          </Button>
          <a
            href={sight.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"
          >
            Wikipedia <ExternalLink className="size-3.5" />
          </a>
        </div>
      </div>
    </Card>
  );
}

const TYPE_KIND: Record<string, PlanDraft['kind']> = {
  Café: 'food',
  Restaurant: 'food',
  'Fast food': 'food',
  'Food court': 'food',
  'Ice cream': 'food',
  Bar: 'food',
  Pub: 'food',
};

/** A place from OpenStreetMap: what it is, how far, opening hours. */
export function OsmPlaceRow({ place, onAdd, countryCode }: { place: OsmPlace } & CardActions) {
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{place.name}</p>
        <p className="text-sm text-muted">
          {[place.type, place.cuisine, formatDistance(place.distance)].filter(Boolean).join(' · ')}
        </p>
        {(place.address || place.openingHours || place.website) && (
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
            {place.address && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3" /> {place.address}
              </span>
            )}
            {place.openingHours && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" /> {place.openingHours}
              </span>
            )}
            {/^https?:\/\//.test(place.website) && (
              <a href={place.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                <Globe className="size-3" /> Website
              </a>
            )}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-1.5">
        <SaveButton
          iconOnly
          place={{ name: place.name, kind: 'place', lat: place.lat, lng: place.lng, countryCode, ref: `osm:${place.id}` }}
        />
        <Button
          size="icon-sm"
          variant="soft"
          aria-label={`Add ${place.name} to a trip`}
          onClick={() =>
            onAdd({
              title: place.name,
              lat: place.lat,
              lng: place.lng,
              location: place.address,
              kind: TYPE_KIND[place.type] ?? 'place',
              notes: [place.type, place.cuisine, place.openingHours].filter(Boolean).join(' · '),
            })
          }
        >
          <Plus />
        </Button>
      </div>
    </li>
  );
}
