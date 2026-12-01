/**
 * Journeys, check-ins and the fun parts (Phase 4): transport and emissions, badges,
 * weekly challenges and streaks. Shared so the app and the server always agree.
 */

/* ---------------- Transport ---------------- */

/**
 * How someone arrived at a check-in, with rough kg of CO₂e per passenger-kilometre.
 * Our own simplified table, based on typical published averages (e.g. UK DEFRA factors);
 * good for comparing choices, not for precise accounting.
 */
export const TRANSPORT_MODES = [
  { id: 'walk', label: 'Walk', emoji: '🚶', kgPerKm: 0, green: true },
  { id: 'bike', label: 'Bike', emoji: '🚲', kgPerKm: 0, green: true },
  { id: 'rickshaw', label: 'Rickshaw', emoji: '🛺', kgPerKm: 0.02, green: true },
  { id: 'bus', label: 'Bus', emoji: '🚌', kgPerKm: 0.1, green: true },
  { id: 'train', label: 'Train', emoji: '🚆', kgPerKm: 0.035, green: true },
  { id: 'metro', label: 'Metro / tram', emoji: '🚇', kgPerKm: 0.03, green: true },
  { id: 'ferry', label: 'Ferry', emoji: '⛴️', kgPerKm: 0.11, green: false },
  { id: 'motorbike', label: 'Motorbike', emoji: '🏍️', kgPerKm: 0.11, green: false },
  { id: 'car', label: 'Car / taxi', emoji: '🚗', kgPerKm: 0.17, green: false },
  { id: 'plane', label: 'Plane', emoji: '✈️', kgPerKm: 0.25, green: false },
] as const;
export type TransportMode = (typeof TRANSPORT_MODES)[number]['id'];
export const TRANSPORT_MODE_IDS = TRANSPORT_MODES.map((m) => m.id) as [TransportMode, ...TransportMode[]];

/** A car with one person: the baseline the eco score compares against. */
export const CAR_KG_PER_KM = 0.17;

export function transportMode(id: string) {
  return TRANSPORT_MODES.find((m) => m.id === id);
}

export function emissionsKg(km: number, mode: TransportMode) {
  return Math.round(km * (transportMode(mode)?.kgPerKm ?? 0) * 10) / 10;
}

/**
 * 0–100: how much lower the emissions were than doing the same distance alone by car.
 * Null when nothing was travelled.
 */
export function ecoScore(km: number, kgCo2: number): number | null {
  if (km <= 0) return null;
  const baseline = km * CAR_KG_PER_KM;
  return Math.max(0, Math.min(100, Math.round(100 * (1 - kgCo2 / baseline))));
}

/* ---------------- Rewards ---------------- */

/** XP for Phase 4 actions (Phase 1–2 rewards are in constants.ts). */
export const JOURNEY_XP = {
  checkIn: 10,
  newCountry: 30,
  newCity: 10,
  photo: 5,
  journal: 5,
  practice: 5,
  finishTrip: 50,
  badge: 25,
  challenge: 40,
  /** Check-ins per day that earn XP (more are welcome, they just don't add XP). */
  checkInsPerDay: 10,
} as const;

/* ---------------- Badges ---------------- */

/** What the badge checks look at. Built by the server from your data. */
export interface ProgressStats {
  countries: number;
  cities: number;
  continents: number;
  km: number;
  daysAbroad: number;
  checkIns: number;
  photos: number;
  greenArrivals: number;
  co2Kg: number;
  tripsPlanned: number;
  tripsFinished: number;
  tripsUnderBudget: number;
  nightCheckIns: number;
  earlyCheckIns: number;
  journalBestStreak: number;
  practiceDays: number;
}

export const BADGES = [
  { id: 'first-trip', name: 'First plan', emoji: '🗺️', description: 'Plan your first trip', test: (s: ProgressStats) => s.tripsPlanned >= 1 },
  { id: 'first-checkin', name: 'Arrived', emoji: '📍', description: 'Make your first check-in', test: (s: ProgressStats) => s.checkIns >= 1 },
  { id: 'explorer-5', name: 'Explorer', emoji: '🧭', description: 'Visit 5 countries', test: (s: ProgressStats) => s.countries >= 5 },
  { id: 'explorer-10', name: 'Globetrotter', emoji: '🌍', description: 'Visit 10 countries', test: (s: ProgressStats) => s.countries >= 10 },
  { id: 'explorer-25', name: 'World legend', emoji: '👑', description: 'Visit 25 countries', test: (s: ProgressStats) => s.countries >= 25 },
  { id: 'continents-3', name: 'Continental', emoji: '🌐', description: 'Visit 3 continents', test: (s: ProgressStats) => s.continents >= 3 },
  { id: 'city-hopper', name: 'City hopper', emoji: '🏙️', description: 'Check in in 10 cities', test: (s: ProgressStats) => s.cities >= 10 },
  { id: 'road-1000', name: 'Long road', emoji: '🛣️', description: 'Travel 1,000 km between check-ins', test: (s: ProgressStats) => s.km >= 1000 },
  { id: 'road-10000', name: 'Distance master', emoji: '🚀', description: 'Travel 10,000 km between check-ins', test: (s: ProgressStats) => s.km >= 10000 },
  { id: 'eco-traveller', name: 'Eco traveller', emoji: '🌱', description: 'Arrive 10 times on foot, by bike or public transport', test: (s: ProgressStats) => s.greenArrivals >= 10 },
  { id: 'night-owl', name: 'Night owl', emoji: '🦉', description: 'Check in between midnight and 4 am', test: (s: ProgressStats) => s.nightCheckIns >= 1 },
  { id: 'early-bird', name: 'Early bird', emoji: '🌅', description: 'Check in between 4 and 6 am', test: (s: ProgressStats) => s.earlyCheckIns >= 1 },
  { id: 'photographer', name: 'Photographer', emoji: '📸', description: 'Add 10 photos to check-ins', test: (s: ProgressStats) => s.photos >= 10 },
  { id: 'journaler', name: 'Storyteller', emoji: '📓', description: 'Write in your journal 7 days in a row', test: (s: ProgressStats) => s.journalBestStreak >= 7 },
  { id: 'polyglot', name: 'Polyglot', emoji: '🗣️', description: 'Practise phrases on 5 days', test: (s: ProgressStats) => s.practiceDays >= 5 },
  { id: 'finisher', name: 'Home again', emoji: '🏁', description: 'Finish a trip and see its recap', test: (s: ProgressStats) => s.tripsFinished >= 1 },
  { id: 'under-budget', name: 'Budget master', emoji: '💰', description: 'Finish a trip within its budget', test: (s: ProgressStats) => s.tripsUnderBudget >= 1 },
] as const;
export type BadgeId = (typeof BADGES)[number]['id'];

/* ---------------- Weekly challenges ---------------- */

/** What the challenge checks count, within the current week. */
export interface WeekCounts {
  checkIns: number;
  photos: number;
  greenArrivals: number;
  journalDays: number;
  practiceDays: number;
  newCities: number;
  saved: number;
}

export const CHALLENGES = [
  { id: 'checkin-3', title: 'Out and about', description: 'Check in 3 times', goal: 3, count: (w: WeekCounts) => w.checkIns },
  { id: 'photos-2', title: 'Snapshots', description: 'Add 2 photos to check-ins', goal: 2, count: (w: WeekCounts) => w.photos },
  { id: 'green-2', title: 'Low-carbon week', description: 'Arrive twice on foot, by bike or public transport', goal: 2, count: (w: WeekCounts) => w.greenArrivals },
  { id: 'journal-3', title: 'Dear diary', description: 'Write in your journal on 3 days', goal: 3, count: (w: WeekCounts) => w.journalDays },
  { id: 'phrases-3', title: 'Say it right', description: 'Practise phrases on 3 days', goal: 3, count: (w: WeekCounts) => w.practiceDays },
  { id: 'new-city-1', title: 'Somewhere new', description: 'Check in in a city you have never been to', goal: 1, count: (w: WeekCounts) => w.newCities },
  { id: 'save-3', title: 'Dream list', description: 'Save 3 places to your wishlist', goal: 3, count: (w: WeekCounts) => w.saved },
] as const;
export type ChallengeId = (typeof CHALLENGES)[number]['id'];

/** The Monday (UTC) that starts the week containing `date`, as YYYY-MM-DD. */
export function weekStart(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const shift = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - shift);
  return d.toISOString().slice(0, 10);
}

/** Three challenges for a week, the same for everyone that week, changing every Monday. */
export function challengesForWeek(week: string) {
  let hash = 0;
  for (const char of week) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const pool = [...CHALLENGES];
  const picked: (typeof CHALLENGES)[number][] = [];
  while (picked.length < 3 && pool.length > 0) {
    hash = (hash * 1103515245 + 12345) >>> 0;
    picked.push(pool.splice(hash % pool.length, 1)[0]!);
  }
  return picked;
}

/* ---------------- Streaks ---------------- */

function previousDay(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Days in a row up to today. Yesterday also counts as "still going",
 * so the streak doesn't look broken before you've had a chance today.
 */
export function currentStreak(dates: Iterable<string>, today: string) {
  const days = new Set(dates);
  let day = days.has(today) ? today : previousDay(today);
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day = previousDay(day);
  }
  return streak;
}

/** The longest run of consecutive days ever. */
export function longestStreak(dates: Iterable<string>) {
  const sorted = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const day of sorted) {
    run = prev && previousDay(day) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

export const JOURNAL_MOODS = ['😀', '😌', '🤩', '😴', '🥲', '😤'] as const;
