import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, LocateFixed, MapPin, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  COUNTRIES,
  todayIso,
  TRANSPORT_MODES,
  tripPhase,
  type CheckInResponse,
  type Rewards,
  type TransportMode,
} from '@tt/shared';
import { ChipGroup } from '@/components/forms/ChipGroup';
import { Select, Textarea } from '@/components/forms/Field';
import { Button, Input, Modal, Skeleton } from '@/components/ui';
import { LazyMapView } from '@/features/map/lazy';
import { PlaceSearch } from '@/features/places/PlaceSearch';
import { useTripList } from '@/features/trips/useTrips';
import { api, ApiError } from '@/lib/api';
import { countryFlag } from '@/lib/format';
import { PHOTO_TYPES, resizeImage } from '@/lib/images';
import { useAfterReward } from './useJourneys';

const MODE_OPTIONS = TRANSPORT_MODES.map((m) => ({ id: m.id, label: `${m.emoji} ${m.label}` }));
const MAX_PHOTOS = 4;

type Spot = { lat: number; lng: number };
type Step = 'locating' | 'manual' | 'form';

export interface CheckInOptions {
  /** Link the check-in to this trip (else the trip happening now, if any). */
  tripId?: string;
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Adds up what several steps earned (the check-in, then each photo). */
function addRewards(a: Rewards, b: Rewards): Rewards {
  return {
    xp: a.xp + b.xp,
    newCountry: a.newCountry ?? b.newCountry,
    newCity: a.newCity ?? b.newCity,
    badges: [...new Set([...a.badges, ...b.badges])],
    challenges: [...new Set([...a.challenges, ...b.challenges])],
    levelUp: a.levelUp || b.levelUp,
  };
}

/**
 * One-tap check-in: finds where you are, names the place, and you add how you got there,
 * a note and photos. Falls back to searching a city if location is off.
 */
export function CheckInModal({ options, onClose }: { options: CheckInOptions | null; onClose: () => void }) {
  const open = options !== null;
  const after = useAfterReward();
  const { data: trips } = useTripList();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>('locating');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [placeName, setPlaceName] = useState('');
  const [city, setCity] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [mode, setMode] = useState<TransportMode>('walk');
  const [tripId, setTripId] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  // Trips happening now first, then upcoming and past ones
  const tripOptions = useMemo(() => {
    const rank = { ongoing: 0, upcoming: 1, past: 2 } as const;
    return [...(trips ?? [])].sort(
      (a, b) => rank[tripPhase(a.startDate, a.endDate)] - rank[tripPhase(b.startDate, b.endDate)],
    );
  }, [trips]);

  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const nameSpot = async (lat: number, lng: number) => {
    try {
      const place = await api.checkins.locate(lat, lng);
      setPlaceName(place.placeName);
      setCity(place.city);
      setCountryCode(place.countryCode ?? '');
    } catch {
      // No name: the traveller types one
    }
  };

  const locate = () => {
    setStep('locating');
    if (!('geolocation' in navigator)) return setStep('manual');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setSpot(here);
        void nameSpot(here.lat, here.lng).finally(() => setStep('form'));
      },
      () => setStep('manual'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  };

  // Start fresh each time it opens
  useEffect(() => {
    if (!open) return;
    setSpot(null);
    setPlaceName('');
    setCity('');
    setCountryCode('');
    setMode('walk');
    setNote('');
    setPhotos([]);
    setSaving(null);
    setTripId(options?.tripId ?? '');
    locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Default to the trip happening now, once trips have loaded
  useEffect(() => {
    if (open && !options?.tripId && !tripId) {
      const ongoing = tripOptions.find((t) => tripPhase(t.startDate, t.endDate) === 'ongoing');
      if (ongoing) setTripId(ongoing.id);
    }
  }, [open, options?.tripId, tripId, tripOptions]);

  const addPhotos = (files: FileList | null) => {
    const picked = [...(files ?? [])].filter((f) => PHOTO_TYPES.includes(f.type));
    if (files && picked.length < files.length) toast.error('Use JPEG, PNG or WebP photos');
    setPhotos((list) => [...list, ...picked].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    if (!spot) return;
    if (!placeName.trim()) return toast.error('Name this place');
    setSaving('Checking in…');
    try {
      let result: CheckInResponse = await api.checkins.create({
        lat: spot.lat,
        lng: spot.lng,
        placeName: placeName.trim().slice(0, 120),
        city: city.trim().slice(0, 80),
        countryCode: countryCode || null,
        mode,
        note: note.trim(),
        tripId: tripId || null,
        localDate: todayIso(),
        localTime: nowTime(),
      });
      let rewards = result.rewards;

      for (const [i, file] of photos.entries()) {
        setSaving(`Uploading photo ${i + 1} of ${photos.length}…`);
        try {
          const next = await api.checkins.addPhoto(result.checkIn.id, await resizeImage(file));
          rewards = addRewards(rewards, next.rewards);
          result = next;
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : 'A photo could not be uploaded');
          if (err instanceof ApiError && err.code === 'UPLOADS_DISABLED') break;
        }
      }

      after({ user: result.user, rewards });
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not check in');
    } finally {
      setSaving(null);
    }
  };

  return (
    <Modal open={open} onOpenChange={(o) => !o && !saving && onClose()} title="Check in" className="max-w-xl">
      {step === 'locating' && (
        <div className="flex flex-col items-center gap-4 py-8 text-center" aria-live="polite">
          <span className="grid size-16 animate-pulse place-items-center rounded-full bg-primary-soft text-primary">
            <LocateFixed className="size-8" />
          </span>
          <p className="font-semibold">Finding where you are…</p>
          <Button variant="ghost" size="sm" onClick={() => setStep('manual')}>
            Choose the place myself
          </Button>
        </div>
      )}

      {step === 'manual' && (
        <div className="flex flex-col gap-4">
          <p className="text-muted">
            We couldn't get your location. Search for the city you're in, or allow location in your browser and try
            again.
          </p>
          <PlaceSearch
            label="Where are you?"
            autoFocus
            onSelect={(p) => {
              setSpot({ lat: p.lat, lng: p.lng });
              setPlaceName(p.name);
              setCity(p.name);
              setCountryCode(p.countryCode ?? '');
              setStep('form');
            }}
          />
          <Button variant="secondary" className="self-start" onClick={locate}>
            <LocateFixed /> Try my location again
          </Button>
        </div>
      )}

      {step === 'form' && spot && (
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <LazyMapView
            className="h-40"
            markers={[{ id: 'here', lat: spot.lat, lng: spot.lng, title: placeName || 'You are here', label: '📍' }]}
          />
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Input
              label="Place"
              value={placeName}
              maxLength={120}
              onChange={(e) => setPlaceName(e.target.value)}
              icon={<MapPin />}
            />
            <Select label="Country" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
              <option value="">Not sure</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {countryFlag(c.code)} {c.name}
                </option>
              ))}
            </Select>
          </div>

          <ChipGroup label="How did you get here?" options={MODE_OPTIONS} value={mode} onChange={setMode} />

          {tripOptions.length > 0 && (
            <Select label="Trip" value={tripId} onChange={(e) => setTripId(e.target.value)}>
              <option value="">Not part of a trip</option>
              {tripOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {countryFlag(t.countryCode)} {t.title}
                </option>
              ))}
            </Select>
          )}

          <Textarea
            label="Note"
            placeholder="What's it like here?"
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Photos ({photos.length}/{MAX_PHOTOS})</span>
            <div className="flex flex-wrap gap-2">
              {previews.map((src, i) => (
                <div key={src} className="relative size-20 overflow-hidden rounded-2xl">
                  <img src={src} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label={`Remove photo ${i + 1}`}
                    onClick={() => setPhotos((list) => list.filter((_, j) => j !== i))}
                    className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="grid size-20 place-items-center rounded-2xl border-2 border-dashed border-line text-muted hover:border-primary/50 hover:text-primary"
                  aria-label="Add photos"
                >
                  <Camera className="size-6" />
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept={PHOTO_TYPES.join(',')}
                multiple
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  addPhotos(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {saving && <span className="mr-auto text-sm text-muted">{saving}</span>}
            <Button variant="ghost" onClick={onClose} disabled={Boolean(saving)}>
              Cancel
            </Button>
            <Button type="submit" loading={Boolean(saving)}>
              <MapPin /> Check in
            </Button>
          </div>
        </form>
      )}

      {step === 'form' && !spot && <Skeleton className="h-40 w-full" />}
    </Modal>
  );
}
