import type { ProgressStats } from '@tt/shared';
import { Skeleton } from '@/components/ui';

const ITEMS: { key: keyof ProgressStats; label: string; emoji: string; format?: (n: number) => string }[] = [
  { key: 'countries', label: 'countries', emoji: '🌍' },
  { key: 'cities', label: 'cities', emoji: '🏙️' },
  { key: 'continents', label: 'continents', emoji: '🧭' },
  { key: 'km', label: 'km travelled', emoji: '🛣️', format: (n) => n.toLocaleString() },
  { key: 'daysAbroad', label: 'days abroad', emoji: '🛂' },
  { key: 'checkIns', label: 'check-ins', emoji: '📍' },
];

/** The big numbers: countries, cities, continents, km, days abroad, check-ins. */
export function StatsStrip({ stats }: { stats: ProgressStats | undefined }) {
  if (!stats) return <Skeleton className="h-24 w-full rounded-3xl" />;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {ITEMS.map(({ key, label, emoji, format }) => (
        <li key={key} className="rounded-2xl border border-line bg-surface p-4 shadow-soft">
          <span className="text-xl" aria-hidden>
            {emoji}
          </span>
          <p className="font-display text-3xl font-bold">{format ? format(stats[key]) : stats[key]}</p>
          <p className="text-sm text-muted">{label}</p>
        </li>
      ))}
    </ul>
  );
}
