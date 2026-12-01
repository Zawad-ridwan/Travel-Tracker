import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  MapPin,
  Plus,
  Receipt,
  Sparkles,
  Stamp as StampIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useToolkit } from '@/components/layout/toolkit';
import {
  Badge,
  buttonVariants,
  Card,
  CardContent,
  ProgressRing,
  Stamp,
} from '@/components/ui';
import { useAuth } from '@/features/auth/useAuth';
import { useCheckIn } from '@/features/journeys/checkInContext';
import { ExploreFeed } from '@/features/places/ExploreFeed';
import { PlaceSearch } from '@/features/places/PlaceSearch';
import { useMapLayers } from '@/features/places/usePlaces';
import { pickNextTrip } from '@/features/trips/display';
import { NextTripCard } from '@/features/trips/NextTripCard';
import { useTripList } from '@/features/trips/useTrips';
import { firstName, greeting, levelProgress, levelTitle } from '@/lib/format';
import { WORLD_COUNTRY_COUNT, XP_PER_LEVEL } from '@tt/shared';

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
};

export default function ExplorePage() {
  const { setOpen: openToolkit } = useToolkit();
  const { user } = useAuth();
  const navigate = useNavigate();
  const checkIn = useCheckIn();
  const { data: trips } = useTripList();
  const xp = user?.xp ?? 0;
  const level = user?.level ?? 1;

  const { data: layers } = useMapLayers();
  const visitedCount = new Set([...(user?.visitedCountries ?? []), ...(layers?.countries.fromTrips ?? [])]).size;
  const worldShare = Math.round((visitedCount / WORLD_COUNTRY_COUNT) * 100);

  const addExpense = () => {
    const next = trips ? pickNextTrip(trips) : undefined;
    if (next) return navigate(`/trips/${next.id}?tab=budget&add=expense`);
    toast('Plan a trip first', { description: 'Expenses belong to a trip.' });
    navigate(user ? '/trips?new=1' : '/trips');
  };

  const quickActions = [
    { label: 'Plan a trip', icon: Plus, onClick: () => navigate(user ? '/trips?new=1' : '/trips') },
    { label: 'Check in', icon: MapPin, onClick: () => checkIn() },
    { label: 'Add expense', icon: Receipt, onClick: addExpense },
    { label: 'Convert money', icon: ArrowLeftRight, onClick: () => openToolkit(true) },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* Hero */}
      <motion.section
        {...fadeUp}
        className="paper-dots relative z-10 rounded-[2rem] border border-line bg-surface p-6 shadow-soft sm:p-10"
      >
        <div className="relative z-10 max-w-xl">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted">
            <Sparkles className="size-4 text-sun" /> {greeting()}, {user ? firstName(user.name) : 'traveller'}
          </p>
          <h1 className="text-5xl font-semibold leading-[1.05] sm:text-6xl">
            Where to <span className="font-black text-primary">next?</span>
          </h1>
          <p className="mt-4 text-lg text-muted">
            Plan trips, track every journey and fill your passport with stamps.
          </p>

          <div className="mt-6" role="search">
            <PlaceSearch
              placeholder="Search a city or town"
              inputClassName="h-13 rounded-full bg-bg shadow-soft"
              onSelect={(place) => navigate(`/places/${place.id}`)}
            />
          </div>
        </div>

        {/* Decorative stamps (desktop only) */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-80 overflow-hidden rounded-r-[2rem] xl:block">
          <Stamp title="Kyoto" label="Arrival" caption="12 Apr" tone="accent" rotate={-12} className="absolute right-40 top-10" animate />
          <Stamp title="Lisbon" label="Visited" caption="03 Sep" tone="primary" rotate={8} size="lg" className="absolute right-6 top-24" animate />
          <Stamp title="Sylhet" label="Entry" caption="21 Jan" shape="rect" tone="sun" rotate={-4} className="absolute bottom-10 right-32" animate />
        </div>
      </motion.section>

      {/* Quick actions */}
      <motion.section {...fadeUp} transition={{ delay: 0.05 }} aria-label="Quick actions">
        <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0">
          {quickActions.map(({ label, icon: Icon, onClick }) => (
            <li key={label} className="shrink-0">
              <button
                type="button"
                onClick={onClick}
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 font-semibold shadow-soft transition-[translate,scale,box-shadow] hover:-translate-y-0.5 hover:shadow-lift active:scale-[0.98]"
              >
                <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-[18px]" />
                </span>
                {label}
              </button>
            </li>
          ))}
        </ul>
      </motion.section>

      {user && !user.onboardingCompleted && (
        <motion.div {...fadeUp} transition={{ delay: 0.08 }}>
          <Card className="border-primary/30 bg-primary-soft/40">
            <CardContent className="flex flex-wrap items-center gap-4">
              <Sparkles className="size-6 text-primary" />
              <p className="flex-1 font-semibold">
                Finish setting up: 3 quick questions tune Explore to you, plus 25 XP.
              </p>
              <Link to="/onboarding" className={buttonVariants()}>
                Let&apos;s go
              </Link>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Next trip + passport + level */}
      <motion.section {...fadeUp} transition={{ delay: 0.1 }} className="grid gap-4 lg:grid-cols-3">
        <NextTripCard />

        <Link to="/map" className="block rounded-3xl">
          <Card interactive className="h-full">
            <CardContent className="flex h-full items-center gap-5">
              <ProgressRing value={worldShare} label="Share of the world visited" tone="accent">
                <span className="font-display text-2xl font-bold">{worldShare}%</span>
              </ProgressRing>
              <div>
                <Badge tone="accent">
                  <StampIcon /> Passport
                </Badge>
                <h2 className="mt-2 text-2xl font-semibold">
                  {visitedCount} of {WORLD_COUNTRY_COUNT}
                </h2>
                <p className="text-sm text-muted">countries visited · mark them on the map</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardContent>
            <div className="flex items-center justify-between">
              <Badge tone="sun">Level {level}</Badge>
              <span className="text-sm font-semibold text-muted">
                {xp % XP_PER_LEVEL} / {XP_PER_LEVEL} XP
              </span>
            </div>
            <h2 className="mt-3 text-2xl font-semibold">{levelTitle(level)}</h2>
            <div
              className="mt-4 h-3 overflow-hidden rounded-full bg-surface-2"
              role="progressbar"
              aria-label="Experience points"
              aria-valuenow={Math.round(levelProgress(xp))}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-sun transition-[width] duration-700"
                style={{ width: `${Math.max(4, levelProgress(xp))}%` }}
              />
            </div>
            <p className="mt-3 text-sm text-muted">
              {!user
                ? 'Sign up to start earning XP.'
                : !user.emailVerified
                  ? 'Confirm your email to earn 25 XP.'
                  : 'Check in, write your journal and finish trips to earn more.'}
            </p>
          </CardContent>
        </Card>
      </motion.section>

      {/* Personalised destinations */}
      <motion.div {...fadeUp} transition={{ delay: 0.15 }}>
        <ExploreFeed />
      </motion.div>
    </div>
  );
}
