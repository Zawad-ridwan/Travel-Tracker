import type { TravelStyle, USER_ROLES } from './constants';
import type { BadgeId, ChallengeId, ProgressStats, TransportMode } from './journeys';
import type { ExpenseCategory, ItemKind, PackingCategory, TripCover } from './trips';

export type UserRole = (typeof USER_ROLES)[number];

/** Response of GET /api/health */
export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  database: 'connected' | 'disconnected';
  uptimeSeconds: number;
  timestamp: string;
}

/** Shape of every error the API sends back. */
export interface ApiErrorResponse {
  error: {
    message: string;
    code?: string;
    /** Field-by-field problems, e.g. { email: ['Enter a valid email'] } */
    fields?: Record<string, string[]>;
  };
}

/** What the API reveals about the logged-in user. Never includes the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  avatarUrl: string | null;
  bio: string;
  homeCountry: string | null;
  travelStyles: TravelStyle[];
  dreamDestination: string;
  profileVisibility: 'public' | 'private';
  onboardingCompleted: boolean;
  /** Countries marked on the scratch map (ISO codes). */
  visitedCountries: string[];
  wishlistCountries: string[];
  /** Privacy: check-ins are saved about 1 km off instead of exactly. */
  hideExactLocations: boolean;
  /** False for people who joined with Google and have not set a password yet. */
  hasPassword: boolean;
  /** "Continue with Google" works for this account. */
  googleLinked: boolean;
  xp: number;
  level: number;
  createdAt: string;
}

/** Which ways to log in this server offers. */
export interface AuthProvidersResponse {
  google: boolean;
}

export interface UserResponse {
  user: PublicUser;
}

export interface MessageResponse {
  message: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** A row in the admin user table. */
export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminStats {
  users: {
    total: number;
    verified: number;
    admins: number;
    newLast7Days: number;
  };
  /** Sign-ups per day for the last 14 days, oldest first. */
  signupsByDay: { date: string; count: number }[];
}

/* ---------------- Trips (Phase 2) ---------------- */

/** One stop or plan in the itinerary. */
export interface TripItem {
  id: string;
  /** The day it happens, or null while it is still an idea. */
  date: string | null;
  /** Position within its day (0 = first). */
  order: number;
  kind: ItemKind;
  title: string;
  /** "HH:mm" or null */
  time: string | null;
  endTime: string | null;
  location: string;
  notes: string;
  /** Planned cost in the trip's currency. */
  cost: number | null;
  /** Location, when the plan came from the map or a guide (or was placed by hand). */
  lat: number | null;
  lng: number | null;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  /** What was paid, in the currency it was paid in. */
  amount: number;
  currency: string;
  /** The same amount in the trip's currency. */
  convertedAmount: number;
  /** 1 unit of `currency` in the trip's currency, when it was converted. */
  rate: number;
  date: string;
  createdAt: string;
}

export interface PackingItem {
  id: string;
  label: string;
  category: PackingCategory;
  packed: boolean;
}

interface TripBase {
  id: string;
  title: string;
  destination: string;
  countryCode: string | null;
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  /** The currency the budget is kept in. */
  currency: string;
  budget: number;
  travelers: number;
  cover: TripCover;
  /** When the traveller pressed "Finish trip" (then the recap is ready). */
  finishedAt: string | null;
  /** Where the destination is, when it was picked from search. */
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A whole trip, as shown on its own page. */
export interface Trip extends TripBase {
  notes: string;
  items: TripItem[];
  expenses: Expense[];
  packing: PackingItem[];
}

/** A trip card in the list: totals instead of every detail. */
export interface TripSummary extends TripBase {
  spent: number;
  plannedCost: number;
  itemCount: number;
  packing: { total: number; packed: number };
}

export interface TripResponse {
  trip: Trip;
}

export interface TripListResponse {
  trips: TripSummary[];
}

/** GET /api/currency/rates — how many of each currency one US dollar buys. */
export interface ExchangeRates {
  base: 'USD';
  rates: Record<string, number>;
  /** When the provider last updated the rates (ISO time). */
  updatedAt: string;
  source: 'exchangerate-api' | 'frankfurter';
}

/* ---------------- Journeys (Phase 4) ---------------- */

export interface CheckInPhoto {
  id: string;
  url: string;
  thumbUrl: string;
}

export interface CheckIn {
  id: string;
  tripId: string | null;
  placeName: string;
  city: string;
  countryCode: string | null;
  lat: number;
  lng: number;
  note: string;
  /** How you got here from the check-in before. */
  mode: TransportMode;
  /** Km from the previous check-in of the same trip (0 for the first). */
  distanceKm: number;
  co2Kg: number;
  /** The traveller's own date and time when checking in. */
  localDate: string;
  localTime: string;
  photos: CheckInPhoto[];
  createdAt: string;
}

/** What an action earned, so the app can celebrate it. */
export interface Rewards {
  xp: number;
  /** A country stamped for the first time. */
  newCountry: string | null;
  newCity: string | null;
  badges: BadgeId[];
  challenges: ChallengeId[];
  levelUp: boolean;
}

export interface CheckInResponse {
  checkIn: CheckIn;
  user: PublicUser;
  rewards: Rewards;
}

export interface CheckInListResponse {
  checkIns: CheckIn[];
}

/** GET /api/checkins/locate — a name for where you are. */
export interface LocateResponse {
  placeName: string;
  city: string;
  countryCode: string | null;
}

export interface PassportStamp {
  countryCode: string;
  /** First check-in there (YYYY-MM-DD), or null for countries marked by hand / from trips. */
  firstVisit: string | null;
  checkIns: number;
  cities: number;
}

export interface ProgressResponse {
  stats: ProgressStats;
  /** Every country counted as visited, with its stamp details. */
  passport: PassportStamp[];
  badges: { id: BadgeId; earnedAt: string }[];
  week: {
    start: string;
    challenges: { id: ChallengeId; progress: number; goal: number; done: boolean }[];
  };
  streaks: { journal: number; practice: number };
  /** Earned just now, while working this out (for a celebration). */
  rewards: Rewards;
  user: PublicUser;
}

export interface JournalEntry {
  id: string;
  date: string;
  text: string;
  mood: string;
  tripId: string | null;
  updatedAt: string;
}

export interface JournalListResponse {
  entries: JournalEntry[];
}

export interface JournalEntryResponse {
  entry: JournalEntry;
  rewards: Rewards;
  user: PublicUser;
}

/** GET /api/trips/:id/recap */
export interface RecapResponse {
  trip: {
    id: string;
    title: string;
    destination: string;
    countryCode: string | null;
    startDate: string;
    endDate: string;
    cover: TripCover;
    currency: string;
    budget: number;
    finishedAt: string | null;
  };
  days: number;
  checkIns: CheckIn[];
  km: number;
  co2Kg: number;
  ecoScore: number | null;
  countries: string[];
  cities: number;
  photos: CheckInPhoto[];
  spent: number;
  plans: number;
  /** Countries stamped for the first time on this trip. */
  newStamps: string[];
}

export interface FinishTripResponse {
  recap: RecapResponse;
  rewards: Rewards;
  user: PublicUser;
}
