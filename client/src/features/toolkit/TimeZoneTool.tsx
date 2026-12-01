import { useState } from 'react';
import { Clock, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { PlaceSearch } from '@/features/places/PlaceSearch';
import { useNow } from '@/features/places/useNow';
import { offsetFrom, timeIn } from '@/lib/format';
import { useNextTripSpot } from './useDefaultCountry';

type Zone = { name: string; timezone: string };

const STORAGE_KEY = 'tt-time-zones';

function loadZones(): Zone[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(saved) ? (saved as Zone[]).filter((z) => z && typeof z.timezone === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveZones(zones: Zone[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(zones));
  } catch {
    // Storage may be blocked; the list still works until the page reloads
  }
}

/** Your time next to the time anywhere else (handy for calling home). */
export function TimeZoneTool() {
  const now = useNow(15_000);
  const nextTrip = useNextTripSpot();
  const [zones, setZones] = useState<Zone[]>(loadZones);
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const update = (next: Zone[]) => {
    setZones(next);
    saveZones(next);
  };

  const rows: (Zone & { removable: boolean })[] = [
    ...(nextTrip?.timezone ? [{ name: `${nextTrip.name} (next trip)`, timezone: nextTrip.timezone, removable: false }] : []),
    ...zones.map((z) => ({ ...z, removable: true })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-3xl bg-accent-soft p-5 text-accent">
        <p className="text-sm font-semibold opacity-80">Your time · {here.replace(/_/g, ' ')}</p>
        <p className="font-display text-5xl font-bold">{timeIn(here, now)}</p>
      </div>

      <PlaceSearch
        label="Add a city"
        onSelect={(p) => {
          if (!p.timezone || zones.some((z) => z.timezone === p.timezone && z.name === p.name)) return;
          update([...zones, { name: p.name, timezone: p.timezone }].slice(-8));
        }}
      />

      {rows.length === 0 ? (
        <p className="text-muted">Add cities to compare their time with yours.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.map((z, i) => (
            <li key={`${z.name}-${i}`} className="flex items-center gap-3 py-3">
              <Clock className="size-5 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{z.name}</span>
                <span className="text-sm text-muted">{offsetFrom(z.timezone, now)}</span>
              </span>
              <span className="font-display text-2xl font-bold">{timeIn(z.timezone, now)}</span>
              {z.removable && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Remove ${z.name}`}
                  onClick={() => update(zones.filter((x) => !(x.name === z.name && x.timezone === z.timezone)))}
                >
                  <X />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
