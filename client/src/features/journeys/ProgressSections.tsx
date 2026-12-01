import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Flame, Footprints, Map as MapIcon, NotebookPen, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import {
  BADGES,
  CHALLENGES,
  countryName,
  JOURNAL_MOODS,
  todayIso,
  type ProgressResponse,
  type PublicUser,
} from '@tt/shared';
import { Textarea } from '@/components/forms/Field';
import { Badge, Button, buttonVariants, Card, CardContent, Skeleton, Stamp } from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDate, formatDay } from '@/lib/format';
import { StatsStrip } from './StatsStrip';
import { useAfterReward, useJournal, useProgress } from './useJourneys';

const TONES = ['primary', 'accent', 'sun'] as const;

/** Everything the Me page shows about travelling: numbers, passport, challenges, streaks, journal, badges. */
export function ProgressSections({ user }: { user: PublicUser }) {
  const { data: progress, isPending } = useProgress();
  const after = useAfterReward();
  const celebrated = useRef(false);

  // Rewards earned since last time (e.g. a badge for planning a trip) are celebrated once
  useEffect(() => {
    if (progress && !celebrated.current) {
      celebrated.current = true;
      if (progress.rewards.xp > 0) after(progress);
    }
  }, [progress, after]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-3xl font-semibold">Your travels</h2>
        <div className="flex gap-2">
          <Link to="/journeys" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <Footprints /> My journeys
          </Link>
          <Link to="/map" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            <MapIcon /> Scratch map
          </Link>
        </div>
      </div>

      <StatsStrip stats={progress?.stats} />
      {isPending || !progress ? (
        <Skeleton className="h-72 w-full rounded-3xl" />
      ) : (
        <>
          <PassportCard user={user} progress={progress} />
          <div className="grid gap-4 lg:grid-cols-2">
            <ChallengesCard progress={progress} />
            <StreaksCard progress={progress} />
          </div>
          <JournalCard />
          <BadgesCard progress={progress} />
        </>
      )}
    </div>
  );
}

function PassportCard({ user, progress }: { user: PublicUser; progress: ProgressResponse }) {
  const stamps = progress.passport;
  return (
    <Card className="overflow-hidden">
      <div className="grid md:grid-cols-[1fr_2.5fr]">
        <div className="flex flex-col justify-between gap-6 bg-primary p-6 text-primary-fg sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] opacity-80">Passport</p>
            <h2 className="mt-2 text-3xl font-semibold text-primary-fg">{user.name}</h2>
          </div>
          <p className="text-sm opacity-90">
            {stamps.length === 0
              ? 'Check in somewhere, or mark countries on the scratch map, to collect your first stamp.'
              : `${stamps.length} ${stamps.length === 1 ? 'stamp' : 'stamps'}. Stamps with a date were earned by checking in.`}
          </p>
        </div>
        <div className="paper-dots grid max-h-[28rem] grid-cols-2 place-items-center gap-4 overflow-y-auto p-6 sm:grid-cols-3 sm:p-8 lg:grid-cols-4">
          {stamps.length === 0 ? (
            <Stamp title="?" label="Next" size="sm" locked />
          ) : (
            stamps.map((s, i) => (
              <Stamp
                key={s.countryCode}
                title={countryName(s.countryCode) ?? s.countryCode}
                label={s.firstVisit ? 'Entry' : 'Visited'}
                caption={
                  s.firstVisit
                    ? formatDate(`${s.firstVisit}T12:00:00Z`, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
                    : undefined
                }
                tone={TONES[i % TONES.length]}
                rotate={((i * 37) % 21) - 10}
                shape={i % 4 === 3 ? 'rect' : 'circle'}
                size="sm"
                className={cn(!s.firstVisit && 'opacity-70')}
              />
            ))
          )}
        </div>
      </div>
    </Card>
  );
}

function ChallengesCard({ progress }: { progress: ProgressResponse }) {
  // The week starts on Monday (UTC); days left until the next set of challenges
  const end = new Date(`${progress.week.start}T00:00:00Z`).getTime() + 7 * 86_400_000;
  const daysLeft = Math.max(1, Math.ceil((end - Date.now()) / 86_400_000));
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-xl font-semibold">
            <Trophy className="size-5 text-sun" /> This week's challenges
          </h3>
          <Badge tone="neutral">{daysLeft} {daysLeft === 1 ? 'day' : 'days'} left</Badge>
        </div>
        <ul className="flex flex-col gap-4">
          {progress.week.challenges.map((c) => {
            const info = CHALLENGES.find((x) => x.id === c.id);
            return (
              <li key={c.id}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {c.done ? '✅ ' : ''}
                    {info?.title}
                  </span>
                  <span className="text-sm text-muted">
                    {c.progress}/{c.goal}
                  </span>
                </div>
                <p className="mb-2 text-sm text-muted">{info?.description} · +40 XP</p>
                <div
                  className="h-2 overflow-hidden rounded-full bg-surface-2"
                  role="progressbar"
                  aria-label={info?.title}
                  aria-valuenow={Math.round((c.progress / c.goal) * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={cn('h-full rounded-full', c.done ? 'bg-success' : 'bg-sun')}
                    style={{ width: `${(c.progress / c.goal) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function StreaksCard({ progress }: { progress: ProgressResponse }) {
  const rows = [
    { label: 'Journal streak', value: progress.streaks.journal, hint: 'Write a few lines each day' },
    { label: 'Phrase streak', value: progress.streaks.practice, hint: 'Practise in Toolkit → Phrasebook' },
  ];
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <h3 className="flex items-center gap-2 text-xl font-semibold">
          <Flame className="size-5 text-primary" /> Streaks
        </h3>
        <ul className="grid grid-cols-2 gap-3">
          {rows.map((r) => (
            <li key={r.label} className="rounded-2xl bg-surface-2/60 p-4">
              <p className="font-display text-4xl font-bold">
                {r.value}
                <span className="text-lg text-muted"> {r.value === 1 ? 'day' : 'days'}</span>
              </p>
              <p className="font-semibold">{r.label}</p>
              <p className="text-xs text-muted">{r.hint}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function JournalCard() {
  const today = todayIso();
  const { data: entries } = useJournal();
  const after = useAfterReward();
  const todays = entries?.find((e) => e.date === today);
  const [text, setText] = useState('');
  const [mood, setMood] = useState<string>(JOURNAL_MOODS[0]);
  const [saving, setSaving] = useState(false);

  // Load today's page once it arrives
  useEffect(() => {
    if (todays) {
      setText(todays.text);
      setMood(todays.mood);
    }
  }, [todays]);

  const save = async () => {
    if (!text.trim()) return toast.error('Write a few words first');
    setSaving(true);
    try {
      const result = await api.journal.save(today, { text: text.trim(), mood: mood as (typeof JOURNAL_MOODS)[number] });
      after(result);
      if (result.rewards.xp === 0) toast.success('Journal saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const earlier = (entries ?? []).filter((e) => e.date !== today).slice(0, 4);

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <h3 className="flex items-center gap-2 text-xl font-semibold">
          <NotebookPen className="size-5 text-accent" /> Travel journal · {formatDay(today)}
        </h3>
        <div role="radiogroup" aria-label="Mood" className="flex gap-2">
          {JOURNAL_MOODS.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={m === mood}
              aria-label={`Mood ${m}`}
              onClick={() => setMood(m)}
              className={cn(
                'grid size-10 place-items-center rounded-full text-xl transition-[scale]',
                m === mood ? 'scale-110 bg-sun-soft ring-2 ring-sun' : 'hover:bg-surface-2',
              )}
            >
              {m}
            </button>
          ))}
        </div>
        <Textarea
          aria-label="Today's journal"
          placeholder="What happened today? What will you remember?"
          maxLength={5000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button className="self-start" loading={saving} onClick={() => void save()}>
          {todays ? 'Update today’s page' : 'Save today’s page (+5 XP)'}
        </Button>
        {earlier.length > 0 && (
          <ul className="flex flex-col divide-y divide-line">
            {earlier.map((e) => (
              <li key={e.id} className="py-3">
                <p className="text-sm font-semibold text-muted">
                  {e.mood} {formatDay(e.date)}
                </p>
                <p className="line-clamp-2">{e.text}</p>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function BadgesCard({ progress }: { progress: ProgressResponse }) {
  const earned = new Map(progress.badges.map((b) => [b.id, b.earnedAt]));
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <h3 className="text-xl font-semibold">
          Badges <span className="text-base text-muted">({earned.size} of {BADGES.length})</span>
        </h3>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {BADGES.map((b) => {
            const when = earned.get(b.id);
            return (
              <li
                key={b.id}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl border p-4 text-center',
                  when ? 'border-sun/50 bg-sun-soft/40' : 'border-dashed border-line opacity-60 grayscale',
                )}
              >
                <span className="text-4xl" aria-hidden>
                  {b.emoji}
                </span>
                <span className="font-semibold">{b.name}</span>
                <span className="text-xs text-muted">{b.description}</span>
                {when && <span className="text-xs font-semibold text-sun">{formatDate(when)}</span>}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
