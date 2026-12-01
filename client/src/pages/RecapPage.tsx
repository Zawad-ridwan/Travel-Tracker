import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, Leaf, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { countryName } from '@tt/shared';
import { Button, buttonVariants, Card, CardContent, EmptyState, Skeleton, Stamp } from '@/components/ui';
import { recapPng, recapSvg } from '@/features/journeys/recapCard';
import { LazyMapView } from '@/features/map/lazy';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { formatMoney } from '@/lib/money';

/** A finished trip's story: the shareable card, new stamps, the route, spending and photos. */
export default function RecapPage() {
  const { tripId = '' } = useParams();
  const { data: recap, isPending, error } = useQuery({
    queryKey: ['trips', 'recap', tripId],
    queryFn: () => api.trips.recap(tripId),
  });
  const [busy, setBusy] = useState(false);
  const svg = useMemo(() => (recap ? recapSvg(recap) : ''), [recap]);
  const svgUrl = useMemo(() => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''), [svg]);

  if (isPending) return <Skeleton className="h-[70vh] w-full rounded-[2rem]" />;
  if (error || !recap) {
    return (
      <EmptyState
        title="Could not load this recap"
        description={error?.message}
        action={
          <Link to="/trips" className={buttonVariants()}>
            Back to trips
          </Link>
        }
      />
    );
  }

  const fileName = `${recap.trip.title.replace(/[^\w-]+/g, '-').toLowerCase() || 'trip'}-recap.png`;

  const download = async () => {
    setBusy(true);
    try {
      const blob = await recapPng(svg);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not make the image');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    setBusy(true);
    try {
      const file = new File([await recapPng(svg)], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: recap.trip.title, text: `My trip: ${recap.trip.title}` });
      } else {
        toast('Sharing images is not supported here, so the card was downloaded instead.');
        await download();
      }
    } catch (err) {
      // Closing the share sheet is not an error worth showing
      if (!(err instanceof DOMException && err.name === 'AbortError')) toast.error('Could not share the card');
    } finally {
      setBusy(false);
    }
  };

  const ordered = recap.checkIns;
  const underBudget = recap.trip.budget > 0 && recap.spent <= recap.trip.budget;

  return (
    <div className="flex flex-col gap-8">
      <Link to={`/trips/${recap.trip.id}`} className="inline-flex items-center gap-2 self-start text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Back to the trip
      </Link>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <img src={svgUrl} alt={`Recap card for ${recap.trip.title}`} className="w-full rounded-[2rem] shadow-lift" />
          <div className="flex gap-2">
            <Button loading={busy} onClick={() => void share()}>
              <Share2 /> Share
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void download()}>
              <Download /> Download image
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">Trip recap</p>
            <h1 className="text-4xl font-semibold sm:text-5xl">{recap.trip.title}</h1>
            {recap.trip.finishedAt ? (
              <p className="mt-2 text-muted">Finished {formatDate(recap.trip.finishedAt)}</p>
            ) : (
              <p className="mt-2 text-muted">A preview: finish the trip to stamp it and earn XP.</p>
            )}
          </div>

          {recap.newStamps.length > 0 && (
            <Card>
              <CardContent>
                <h2 className="mb-4 text-xl font-semibold">New stamps</h2>
                <div className="flex flex-wrap gap-4">
                  {recap.newStamps.map((code, i) => (
                    <Stamp key={code} title={countryName(code) ?? code} label="Entry" tone={i % 2 ? 'accent' : 'primary'} rotate={i % 2 ? 6 : -8} animate />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardContent>
                <p className="text-sm font-semibold text-muted">Spent</p>
                <p className="font-display text-3xl font-bold">{formatMoney(recap.spent, recap.trip.currency)}</p>
                <p className="text-sm text-muted">
                  {recap.trip.budget > 0
                    ? `${underBudget ? 'Within' : 'Over'} the ${formatMoney(recap.trip.budget, recap.trip.currency)} budget`
                    : 'No budget was set'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-muted">
                  <Leaf className="size-4 text-success" /> Eco score
                </p>
                <p className="font-display text-3xl font-bold">{recap.ecoScore === null ? '—' : `${recap.ecoScore}/100`}</p>
                <p className="text-sm text-muted">
                  {recap.ecoScore === null
                    ? 'Check in at a few stops to measure it.'
                    : `About ${recap.co2Kg} kg CO₂ over ${recap.km} km, compared with driving alone.`}
                </p>
              </CardContent>
            </Card>
          </div>

          {ordered.length > 0 && (
            <LazyMapView
              className="h-80"
              lines={[{ id: 'route', points: ordered.map((c) => [c.lat, c.lng] as [number, number]) }]}
              markers={ordered.map((c, i) => ({ id: c.id, lat: c.lat, lng: c.lng, label: String(i + 1), tone: 'accent' as const, title: c.placeName }))}
            />
          )}

          {recap.photos.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-semibold">Top photos</h2>
              <ul className="grid grid-cols-3 gap-2">
                {recap.photos.map((p, i) => (
                  <li key={p.id}>
                    <a href={p.url} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl">
                      <img src={p.thumbUrl} alt={`Trip photo ${i + 1}`} loading="lazy" className="size-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
