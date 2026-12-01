import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { tripDates, tripPhase, type ItemKind } from '@tt/shared';
import { Select } from '@/components/forms/Field';
import { Button, buttonVariants, EmptyState, Modal, Skeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/useAuth';
import { COVER_STYLES } from '@/features/trips/covers';
import { useStoreTrip, useTripList } from '@/features/trips/useTrips';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { countryFlag, formatDateRange, formatDay } from '@/lib/format';

/** A place about to become a plan. */
export interface PlanDraft {
  title: string;
  lat: number;
  lng: number;
  location?: string;
  kind?: ItemKind;
  notes?: string;
}

interface AddToTripModalProps {
  draft: PlanDraft | null;
  onClose: () => void;
}

/** "Add to trip": pick a trip and a day (or Ideas), and the place becomes a plan with its location. */
export function AddToTripModal({ draft, onClose }: AddToTripModalProps) {
  const { isLoggedIn } = useAuth();
  const { data: trips, isPending } = useTripList();
  const storeTrip = useStoreTrip();
  const [tripId, setTripId] = useState('');
  const [date, setDate] = useState('');

  // Trips happening now and coming up first; past trips last
  const sorted = useMemo(() => {
    const rank = { ongoing: 0, upcoming: 1, past: 2 } as const;
    return [...(trips ?? [])].sort(
      (a, b) =>
        rank[tripPhase(a.startDate, a.endDate)] - rank[tripPhase(b.startDate, b.endDate)] ||
        a.startDate.localeCompare(b.startDate),
    );
  }, [trips]);

  // Start fresh for each place
  useEffect(() => {
    if (draft) {
      setTripId('');
      setDate('');
    }
  }, [draft]);

  // Until the traveller picks one, the first trip in the list is chosen
  const trip = sorted.find((t) => t.id === tripId) ?? sorted[0];
  const selectedId = trip?.id ?? '';

  const add = useMutation({
    mutationFn: () =>
      api.trips.addItem(selectedId, {
        title: draft!.title.slice(0, 120),
        kind: draft!.kind ?? 'place',
        location: (draft!.location ?? '').slice(0, 160),
        notes: (draft!.notes ?? '').slice(0, 1000),
        lat: draft!.lat,
        lng: draft!.lng,
        date: date || null,
      }),
    onSuccess: ({ trip: updated }) => {
      storeTrip(updated);
      toast.success(`Added to ${updated.title}`, {
        description: date ? `Day ${tripDates(updated.startDate, updated.endDate).indexOf(date) + 1}` : 'In Ideas',
      });
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Modal
      open={draft !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Add to a trip"
      description={draft ? `${draft.title}${draft.location ? ` · ${draft.location}` : ''}` : undefined}
    >
      {!isLoggedIn ? (
        <EmptyState
          title="Log in to plan trips"
          description="Trips are saved in your free account."
          action={
            <Link to="/login" className={buttonVariants()}>
              Log in
            </Link>
          }
        />
      ) : isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : sorted.length === 0 ? (
        <EmptyState
          title="No trips yet"
          description="Plan a trip first, then add places to it."
          action={
            <Link to="/trips?new=1" className={buttonVariants()} onClick={onClose}>
              <Plus /> Plan a trip
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          <div role="radiogroup" aria-label="Trip" className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
            {sorted.map((t) => {
              const selected = t.id === selectedId;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setTripId(t.id);
                    setDate('');
                  }}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border-2 p-2 text-left transition-colors',
                    selected ? 'border-primary bg-primary-soft/40' : 'border-line hover:border-primary/40',
                  )}
                >
                  <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl text-xl', COVER_STYLES[t.cover].className)}>
                    {countryFlag(t.countryCode) || '🧭'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{t.title}</span>
                    <span className="block text-sm text-muted">{formatDateRange(t.startDate, t.endDate)}</span>
                  </span>
                  {selected && <Check className="mr-2 size-5 text-primary" />}
                </button>
              );
            })}
          </div>

          {trip && (
            <Select label="Day" value={date} onChange={(e) => setDate(e.target.value)}>
              <option value="">💡 Ideas (decide later)</option>
              {tripDates(trip.startDate, trip.endDate).map((d, i) => (
                <option key={d} value={d}>
                  Day {i + 1} · {formatDay(d)}
                </option>
              ))}
            </Select>
          )}

          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={add.isPending} disabled={!selectedId} onClick={() => add.mutate()}>
              <Plus /> Add plan
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
