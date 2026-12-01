import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Camera, Pencil, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { TRANSPORT_MODES, transportMode, type CheckIn, type TransportMode } from '@tt/shared';
import { ChipGroup } from '@/components/forms/ChipGroup';
import { Select, Textarea } from '@/components/forms/Field';
import { Badge, Button, Input, Modal } from '@/components/ui';
import { useTripList } from '@/features/trips/useTrips';
import { api, ApiError } from '@/lib/api';
import { countryFlag, formatDistance } from '@/lib/format';
import { PHOTO_TYPES, resizeImage } from '@/lib/images';
import { useAfterReward, useDeleteCheckIn } from './useJourneys';

/** One moment of a journey in the timeline. */
export function CheckInCard({ checkIn, tripTitle }: { checkIn: CheckIn; tripTitle?: string }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const remove = useDeleteCheckIn();
  const after = useAfterReward();
  const mode = transportMode(checkIn.mode);

  const addPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return toast.error('Use a JPEG, PNG or WebP photo');
    setUploading(true);
    try {
      after(await api.checkins.addPhoto(checkIn.id, await resizeImage(file)));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'The photo could not be uploaded');
    } finally {
      setUploading(false);
    }
  };

  return (
    <article className="relative rounded-3xl border border-line bg-surface p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-xl" title={mode?.label}>
          {mode?.emoji ?? '📍'}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-semibold">
            {countryFlag(checkIn.countryCode)} {checkIn.placeName}
          </h3>
          <p className="text-sm text-muted">
            {[
              checkIn.localTime,
              checkIn.city && checkIn.city !== checkIn.placeName ? checkIn.city : '',
              checkIn.distanceKm > 0 ? `${formatDistance(checkIn.distanceKm * 1000)} by ${mode?.label.toLowerCase() ?? 'travel'}` : '',
              checkIn.co2Kg > 0 ? `${checkIn.co2Kg} kg CO₂` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {tripTitle && checkIn.tripId && (
            <Link to={`/trips/${checkIn.tripId}`} className="mt-1 inline-block">
              <Badge tone="primary">✈ {tripTitle}</Badge>
            </Link>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <Button size="icon-sm" variant="ghost" aria-label="Add a photo" loading={uploading} disabled={checkIn.photos.length >= 4} onClick={() => fileRef.current?.click()}>
            {!uploading && <Camera />}
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Edit check-in" onClick={() => setEditing(true)}>
            <Pencil />
          </Button>
          <Button
            size="icon-sm"
            variant={confirm ? 'danger' : 'ghost'}
            aria-label={confirm ? 'Tap again to delete' : 'Delete check-in'}
            loading={remove.isPending}
            onClick={() => (confirm ? remove.mutate(checkIn.id) : setConfirm(true))}
            onBlur={() => setConfirm(false)}
          >
            {!remove.isPending && <Trash2 />}
          </Button>
        </div>
      </div>

      {checkIn.note && <p className="mt-3 whitespace-pre-line">{checkIn.note}</p>}

      {checkIn.photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-4 gap-2">
          {checkIn.photos.map((p, i) => (
            <li key={p.id}>
              <a href={p.url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-xl">
                <img src={p.thumbUrl} alt={`${checkIn.placeName}, photo ${i + 1}`} loading="lazy" className="size-full object-cover transition-transform hover:scale-105" />
              </a>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={fileRef}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void addPhoto(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <EditCheckInModal checkIn={checkIn} open={editing} onClose={() => setEditing(false)} />
    </article>
  );
}

const MODE_OPTIONS = TRANSPORT_MODES.map((m) => ({ id: m.id, label: `${m.emoji} ${m.label}` }));

function EditCheckInModal({ checkIn, open, onClose }: { checkIn: CheckIn; open: boolean; onClose: () => void }) {
  const after = useAfterReward();
  const { data: trips } = useTripList();
  const [placeName, setPlaceName] = useState(checkIn.placeName);
  const [note, setNote] = useState(checkIn.note);
  const [mode, setMode] = useState<TransportMode>(checkIn.mode);
  const [tripId, setTripId] = useState(checkIn.tripId ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setPlaceName(checkIn.placeName);
      setNote(checkIn.note);
      setMode(checkIn.mode);
      setTripId(checkIn.tripId ?? '');
    }
  }, [open, checkIn]);

  const save = async () => {
    if (!placeName.trim()) return toast.error('Name this place');
    setSaving(true);
    try {
      after(await api.checkins.update(checkIn.id, { placeName: placeName.trim(), note: note.trim(), mode, tripId: tripId || null }));
      toast.success('Check-in updated');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const removePhoto = async (photoId: string) => {
    try {
      after(await api.checkins.removePhoto(checkIn.id, photoId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove the photo');
    }
  };

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Edit check-in" className="max-w-xl">
      <div className="flex flex-col gap-5">
        <Input label="Place" value={placeName} maxLength={120} onChange={(e) => setPlaceName(e.target.value)} />
        <ChipGroup label="How did you get here?" options={MODE_OPTIONS} value={mode} onChange={setMode} />
        <Select label="Trip" value={tripId} onChange={(e) => setTripId(e.target.value)}>
          <option value="">Not part of a trip</option>
          {(trips ?? []).map((t) => (
            <option key={t.id} value={t.id}>
              {countryFlag(t.countryCode)} {t.title}
            </option>
          ))}
        </Select>
        <Textarea label="Note" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        {checkIn.photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {checkIn.photos.map((p, i) => (
              <div key={p.id} className="relative size-20 overflow-hidden rounded-2xl">
                <img src={p.thumbUrl} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => void removePhoto(p.id)}
                  className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={saving} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </div>
    </Modal>
  );
}
