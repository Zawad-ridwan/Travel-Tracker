import {
  BADGES,
  challengesForWeek,
  continentOf,
  currentStreak,
  JOURNEY_XP,
  longestStreak,
  transportMode,
  weekStart,
  type BadgeId,
  type ChallengeId,
  type PassportStamp,
  type ProgressResponse,
  type ProgressStats,
  type Rewards,
  type WeekCounts,
} from '@tt/shared';
import { levelForXp, toPublicUser } from '../lib/serialize';
import { CheckIn } from '../models/CheckIn';
import { JournalEntry } from '../models/JournalEntry';
import { SavedPlace } from '../models/SavedPlace';
import { Trip } from '../models/Trip';
import type { UserDocument } from '../models/User';

/**
 * The progress engine: turns a traveller's check-ins, trips, journal and practice into
 * stats, a passport of stamps, badges, weekly challenges and streaks, and hands out the
 * XP for anything newly earned. Everything is worked out from the saved data, so it is
 * always right (and can't drift) even if something was deleted.
 */

/** A check-in counts as a green arrival if you travelled a little and chose a low-carbon way. */
const isGreenArrival = (c: { mode: string; distanceKm: number }) =>
  Boolean(transportMode(c.mode)?.green) && c.distanceKm >= 0.2;

const cityKey = (c: { countryCode: string | null; city: string; placeName: string }) =>
  `${c.countryCode ?? '?'}|${(c.city || c.placeName).trim().toLowerCase()}`;

export function emptyRewards(): Rewards {
  return { xp: 0, newCountry: null, newCity: null, badges: [], challenges: [], levelUp: false };
}

/** Collects everything the badges, challenges and passport need. */
export async function collect(user: UserDocument, today: string) {
  const userId = user._id;
  const week = weekStart();
  const weekStartDate = new Date(`${week}T00:00:00Z`);

  const [checkIns, trips, journal, savedThisWeek] = await Promise.all([
    CheckIn.find({ userId })
      .select('countryCode city placeName localDate localTime mode distanceKm co2Kg photos.createdAt createdAt')
      .sort({ createdAt: 1 })
      .lean(),
    Trip.find({ ownerId: userId })
      .select('countryCode startDate budget finishedAt expenses.convertedAmount')
      .lean(),
    JournalEntry.find({ userId }).select('date').lean(),
    SavedPlace.countDocuments({ userId, createdAt: { $gte: weekStartDate } }),
  ]);

  // Countries: stamped by check-ins, from trips that have started, and marked by hand
  const stampCountries = new Map<string, { firstVisit: string; checkIns: number; cities: Set<string> }>();
  const firstSeenCity = new Map<string, Date>();
  for (const c of checkIns) {
    firstSeenCity.set(cityKey(c), firstSeenCity.get(cityKey(c)) ?? c.createdAt);
    if (!c.countryCode) continue;
    const stamp = stampCountries.get(c.countryCode) ?? { firstVisit: c.localDate, checkIns: 0, cities: new Set() };
    stamp.checkIns++;
    stamp.cities.add(cityKey(c));
    if (c.localDate < stamp.firstVisit) stamp.firstVisit = c.localDate;
    stampCountries.set(c.countryCode, stamp);
  }
  const tripCountries = trips.flatMap((t) => (t.countryCode && t.startDate <= today ? [t.countryCode] : []));
  const allCountries = new Set([...stampCountries.keys(), ...tripCountries, ...user.visitedCountries]);

  const passport: PassportStamp[] = [...allCountries]
    .map((code) => {
      const stamp = stampCountries.get(code);
      return {
        countryCode: code,
        firstVisit: stamp?.firstVisit ?? null,
        checkIns: stamp?.checkIns ?? 0,
        cities: stamp?.cities.size ?? 0,
      };
    })
    .sort((a, b) => (a.firstVisit ?? '9999').localeCompare(b.firstVisit ?? '9999') || a.countryCode.localeCompare(b.countryCode));

  const finished = trips.filter((t) => t.finishedAt);
  const spentOf = (t: (typeof trips)[number]) =>
    (t.expenses ?? []).reduce((sum, e) => sum + (e.convertedAmount ?? 0), 0);
  const journalDates = journal.map((j) => j.date);

  const stats: ProgressStats = {
    countries: allCountries.size,
    cities: firstSeenCity.size,
    continents: new Set([...allCountries].map(continentOf).filter(Boolean)).size,
    km: Math.round(checkIns.reduce((sum, c) => sum + (c.distanceKm ?? 0), 0)),
    daysAbroad: new Set(
      checkIns.filter((c) => c.countryCode && c.countryCode !== user.homeCountry).map((c) => c.localDate),
    ).size,
    checkIns: checkIns.length,
    photos: checkIns.reduce((sum, c) => sum + (c.photos?.length ?? 0), 0),
    greenArrivals: checkIns.filter(isGreenArrival).length,
    co2Kg: Math.round(checkIns.reduce((sum, c) => sum + (c.co2Kg ?? 0), 0)),
    tripsPlanned: trips.length,
    tripsFinished: finished.length,
    tripsUnderBudget: finished.filter((t) => t.budget > 0 && spentOf(t) <= t.budget).length,
    nightCheckIns: checkIns.filter((c) => c.localTime < '04:00').length,
    earlyCheckIns: checkIns.filter((c) => c.localTime >= '04:00' && c.localTime < '06:00').length,
    journalBestStreak: longestStreak(journalDates),
    practiceDays: user.practiceDays.length,
  };

  const thisWeek = checkIns.filter((c) => c.createdAt >= weekStartDate);
  const weekCounts: WeekCounts = {
    checkIns: thisWeek.length,
    photos: checkIns.reduce(
      (sum, c) => sum + (c.photos ?? []).filter((p) => p.createdAt && p.createdAt >= weekStartDate).length,
      0,
    ),
    greenArrivals: thisWeek.filter(isGreenArrival).length,
    journalDays: journalDates.filter((d) => d >= week).length,
    practiceDays: user.practiceDays.filter((d) => d >= week).length,
    newCities: [...firstSeenCity.values()].filter((first) => first >= weekStartDate).length,
    saved: savedThisWeek,
  };

  return {
    stats,
    passport,
    week,
    weekCounts,
    streaks: { journal: currentStreak(journalDates, today), practice: currentStreak(user.practiceDays, today) },
  };
}

/**
 * Works out progress and awards anything newly earned (badges, finished weekly challenges).
 * `rewards` can carry XP the caller already gave (e.g. for a check-in), so one celebration
 * covers it all. Saves the user if anything changed.
 */
export async function evaluate(
  user: UserDocument,
  today: string,
  rewards: Rewards = emptyRewards(),
  xpBefore = user.xp,
): Promise<ProgressResponse> {
  const data = await collect(user, today);
  let changed = user.isModified();

  const owned = new Set(user.badges.map((b) => b.id));
  for (const badge of BADGES) {
    if (!owned.has(badge.id) && badge.test(data.stats)) {
      user.badges.push({ id: badge.id, earnedAt: new Date() });
      user.xp += JOURNEY_XP.badge;
      rewards.xp += JOURNEY_XP.badge;
      rewards.badges.push(badge.id as BadgeId);
      changed = true;
    }
  }

  const challenges = challengesForWeek(data.week).map((c) => {
    const progress = c.count(data.weekCounts);
    const key = `${data.week}:${c.id}`;
    const done = progress >= c.goal;
    if (done && !user.completedChallenges.includes(key)) {
      user.completedChallenges = [...user.completedChallenges, key].slice(-60);
      user.xp += JOURNEY_XP.challenge;
      rewards.xp += JOURNEY_XP.challenge;
      rewards.challenges.push(c.id as ChallengeId);
      changed = true;
    }
    return { id: c.id as ChallengeId, progress: Math.min(progress, c.goal), goal: c.goal, done };
  });

  rewards.levelUp = levelForXp(user.xp) > levelForXp(xpBefore);
  if (changed) await user.save();

  return {
    stats: data.stats,
    passport: data.passport,
    badges: user.badges.map((b) => ({ id: b.id as BadgeId, earnedAt: b.earnedAt.toISOString() })),
    week: { start: data.week, challenges },
    streaks: data.streaks,
    rewards,
    user: toPublicUser(user),
  };
}
