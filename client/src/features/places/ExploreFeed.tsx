import { Link } from 'react-router';
import { RefreshCw, Sparkles } from 'lucide-react';
import { countryName } from '@tt/shared';
import { Photo } from '@/components/Photo';
import { Badge, Button, Card, Skeleton } from '@/components/ui';
import { countryFlag } from '@/lib/format';
import { useFeed } from './usePlaces';

/** Destinations picked for you (or a daily mix for visitors), each linking to its guide. */
export function ExploreFeed() {
  const { data, isPending, error, refetch, isFetching } = useFeed();

  return (
    <section aria-labelledby="feed-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 id="feed-title" className="text-3xl font-semibold">
          {data?.personalised ? 'Picked for you' : 'Get inspired'}
        </h2>
        {data?.personalised && (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
            <Sparkles className="size-4 text-sun" /> Based on your travel style
          </span>
        )}
      </div>

      {isPending ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <li key={i}>
              <Skeleton className="aspect-[4/3] w-full rounded-3xl" />
            </li>
          ))}
        </ul>
      ) : error || !data ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="font-semibold">{error?.message ?? 'Could not load destinations.'}</p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => void refetch()}>
            <RefreshCw /> Try again
          </Button>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((d) => (
            <li key={d.id}>
              <Link to={`/places/${d.id}`} className="group block h-full rounded-3xl">
                <Card interactive className="h-full overflow-hidden">
                  <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                    {d.image ? (
                      <Photo
                        src={d.image}
                        alt=""
                        className="size-full transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="size-full bg-linear-to-br from-[#155e63] via-[#1f7a73] to-[#e0763f]" />
                    )}
                    <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/10 to-transparent" />
                    <Badge className="absolute left-4 top-4 bg-white/90 text-on-light">{d.reason}</Badge>
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                      <p className="text-sm font-semibold opacity-90">
                        {countryFlag(d.countryCode)} {countryName(d.countryCode) ?? d.region}
                      </p>
                      <h3 className="text-2xl font-semibold text-white">{d.name}</h3>
                    </div>
                  </div>
                  <p className="p-4 text-muted">{d.blurb}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
