import { Droplets, RefreshCw, Sunrise, Sunset, Wind } from 'lucide-react';
import { Button, Card, CardContent, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useWeather } from './usePlaces';
import { describeWeather, weatherTip } from './weatherCodes';

const dayName = (date: string, i: number) =>
  i === 0
    ? 'Today'
    : new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

const time = (iso: string) => iso.slice(11, 16);

/** Now and the next 7 days at a spot. Weather data by Open-Meteo.com (CC BY 4.0). */
export function WeatherCard({ lat, lng, compact = false }: { lat: number; lng: number; compact?: boolean }) {
  const { data, isPending, error, refetch, isFetching } = useWeather({ lat, lng });

  if (isPending) return <Skeleton className={cn('w-full rounded-3xl', compact ? 'h-40' : 'h-64')} />;
  if (error || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3">
          <p className="font-semibold">{error?.message ?? 'Weather is unavailable right now.'}</p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => void refetch()}>
            <RefreshCw /> Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const now = describeWeather(data.current.code, data.current.isDay);
  const NowIcon = now.icon;
  const today = data.days[0];

  return (
    <Card>
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-2xl bg-sun-soft text-sun">
            <NowIcon className="size-9" />
          </span>
          <div className="flex-1">
            <p className="font-display text-4xl font-bold">{Math.round(data.current.temperature)}°C</p>
            <p className="text-muted">
              {now.label} · feels like {Math.round(data.current.feelsLike)}°
            </p>
          </div>
          {!compact && (
            <ul className="hidden flex-col gap-1 text-sm text-muted sm:flex">
              <li className="inline-flex items-center gap-1.5">
                <Droplets className="size-4" /> {data.current.humidity}% humidity
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Wind className="size-4" /> {Math.round(data.current.wind)} km/h wind
              </li>
              {today && (
                <li className="inline-flex items-center gap-1.5">
                  <Sunrise className="size-4" /> {time(today.sunrise)} <Sunset className="ml-1 size-4" /> {time(today.sunset)}
                </li>
              )}
            </ul>
          )}
        </div>

        <ol className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {data.days.slice(0, compact ? 5 : 7).map((d, i) => {
            const { label, icon: Icon } = describeWeather(d.code);
            return (
              <li
                key={d.date}
                className="flex min-w-16 flex-1 flex-col items-center gap-1 rounded-2xl bg-surface-2/60 px-2 py-3 text-center"
                title={label}
              >
                <span className="text-xs font-bold uppercase tracking-wider text-muted">{dayName(d.date, i)}</span>
                <Icon className="size-5 text-accent" aria-label={label} />
                <span className="text-sm font-semibold">
                  {Math.round(d.max)}° <span className="text-muted">{Math.round(d.min)}°</span>
                </span>
                {d.rainChance !== null && d.rainChance >= 20 && (
                  <span className="text-xs text-accent">{d.rainChance}%</span>
                )}
              </li>
            );
          })}
        </ol>

        <p className="flex flex-wrap justify-between gap-2 text-xs text-muted">
          <span>{weatherTip(data.days)}</span>
          <a href="https://open-meteo.com" target="_blank" rel="noreferrer" className="underline underline-offset-2">
            Weather data by Open-Meteo.com
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
