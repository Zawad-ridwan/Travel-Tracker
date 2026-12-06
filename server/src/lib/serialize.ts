import type { Types } from 'mongoose';
import {
  XP_PER_LEVEL,
  type AdminUserRow,
  type CheckIn,
  type CheckInPhoto,
  type JournalEntry,
  type PublicUser,
  type SavedPlace,
  type Trip,
  type TripCover,
  type TripSummary,
} from '@tt/shared';
import type { CheckInDocument } from '../models/CheckIn';
import type { JournalEntryDocument } from '../models/JournalEntry';
import type { SavedPlaceDocument } from '../models/SavedPlace';
import type { TripDocument } from '../models/Trip';
import type { UserDocument } from '../models/User';

export function levelForXp(xp: number) {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

/** The only shape in which a user ever leaves the server. Never includes the password hash. */
export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user.id as string,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
    avatarUrl: user.avatarUrl ?? null,
    bio: user.bio ?? '',
    homeCountry: user.homeCountry ?? null,
    travelStyles: [...(user.travelStyles ?? [])],
    dreamDestination: user.dreamDestination ?? '',
    profileVisibility: user.profileVisibility,
    onboardingCompleted: user.onboardingCompleted,
    visitedCountries: [...(user.visitedCountries ?? [])],
    wishlistCountries: [...(user.wishlistCountries ?? [])],
    hideExactLocations: user.hideExactLocations ?? false,
    hasPassword: user.passwordSet !== false,
    googleLinked: Boolean(user.googleId),
    xp: user.xp,
    level: levelForXp(user.xp),
    createdAt: user.createdAt.toISOString(),
  };
}

export function toAdminUserRow(user: UserDocument): AdminUserRow {
  return {
    id: user.id as string,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}

/** A whole trip, with the itinerary in day order. */
export function toTrip(trip: TripDocument): Trip {
  return {
    id: trip.id as string,
    title: trip.title,
    destination: trip.destination,
    countryCode: trip.countryCode ?? null,
    startDate: trip.startDate,
    endDate: trip.endDate,
    currency: trip.currency,
    budget: trip.budget,
    travelers: trip.travelers,
    cover: trip.cover,
    finishedAt: trip.finishedAt ? trip.finishedAt.toISOString() : null,
    lat: trip.lat ?? null,
    lng: trip.lng ?? null,
    timezone: trip.timezone ?? null,
    notes: trip.notes,
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
    items: trip.items
      .map((item) => ({
        id: item._id.toString(),
        date: item.date ?? null,
        order: item.order,
        kind: item.kind,
        title: item.title,
        time: item.time ?? null,
        endTime: item.endTime ?? null,
        location: item.location ?? '',
        notes: item.notes ?? '',
        cost: item.cost ?? null,
        lat: item.lat ?? null,
        lng: item.lng ?? null,
      }))
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.order - b.order),
    expenses: trip.expenses
      .map((e) => ({
        id: e._id.toString(),
        title: e.title,
        category: e.category,
        amount: e.amount,
        currency: e.currency,
        convertedAmount: e.convertedAmount,
        rate: e.rate,
        date: e.date,
        // Set when the trip is saved; the fallback only guards against odd old data
        createdAt: (e.createdAt ?? new Date(0)).toISOString(),
      }))
      // Newest first
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    packing: trip.packing.map((p) => ({
      id: p._id.toString(),
      label: p.label,
      category: p.category,
      packed: p.packed,
    })),
  };
}

/** One row from the trip-list query in routes/trips.ts. */
export interface TripSummaryRow {
  _id: Types.ObjectId;
  title: string;
  destination: string;
  countryCode: string | null;
  startDate: string;
  endDate: string;
  currency: string;
  budget: number;
  travelers: number;
  cover: TripCover;
  finishedAt: Date | null;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  createdAt: Date;
  updatedAt: Date;
  spent: number;
  plannedCost: number;
  itemCount: number;
  packingTotal: number;
  packingPacked: number;
}

export function toTripSummary(row: TripSummaryRow): TripSummary {
  return {
    id: row._id.toString(),
    title: row.title,
    destination: row.destination ?? '',
    countryCode: row.countryCode ?? null,
    startDate: row.startDate,
    endDate: row.endDate,
    currency: row.currency,
    budget: row.budget ?? 0,
    travelers: row.travelers ?? 1,
    cover: row.cover ?? 'sunset',
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    timezone: row.timezone ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    spent: Math.round((row.spent ?? 0) * 100) / 100,
    plannedCost: Math.round((row.plannedCost ?? 0) * 100) / 100,
    itemCount: row.itemCount ?? 0,
    packing: { total: row.packingTotal ?? 0, packed: row.packingPacked ?? 0 },
  };
}

export function toSavedPlace(place: SavedPlaceDocument): SavedPlace {
  return {
    id: place.id as string,
    name: place.name,
    kind: place.kind,
    lat: place.lat,
    lng: place.lng,
    countryCode: place.countryCode ?? null,
    ref: place.ref,
    link: place.link ?? null,
    createdAt: place.createdAt.toISOString(),
  };
}

/** Cloudinary resizes on the fly: a square thumbnail and a screen-sized version. */
export function photoUrls(url: string): Omit<CheckInPhoto, 'id'> {
  return {
    url: url.replace('/upload/', '/upload/c_limit,w_1600,f_auto,q_auto/'),
    thumbUrl: url.replace('/upload/', '/upload/c_fill,w_400,h_400,f_auto,q_auto/'),
  };
}

/** Works for both full documents and plain objects from .lean(). */
type CheckInLike = Pick<
  CheckInDocument,
  'placeName' | 'city' | 'countryCode' | 'lat' | 'lng' | 'note' | 'mode' | 'distanceKm' | 'co2Kg' | 'localDate' | 'localTime' | 'createdAt'
> & {
  _id: Types.ObjectId;
  tripId?: Types.ObjectId | null;
  photos: { _id: Types.ObjectId; url: string }[];
};

export function toCheckIn(c: CheckInLike): CheckIn {
  return {
    id: c._id.toString(),
    tripId: c.tripId ? c.tripId.toString() : null,
    placeName: c.placeName,
    city: c.city ?? '',
    countryCode: c.countryCode ?? null,
    lat: c.lat,
    lng: c.lng,
    note: c.note ?? '',
    mode: c.mode,
    distanceKm: c.distanceKm ?? 0,
    co2Kg: c.co2Kg ?? 0,
    localDate: c.localDate,
    localTime: c.localTime,
    photos: (c.photos ?? []).map((p) => ({ id: p._id.toString(), ...photoUrls(p.url) })),
    createdAt: c.createdAt.toISOString(),
  };
}

export function toJournalEntry(e: JournalEntryDocument): JournalEntry {
  return {
    id: e.id as string,
    date: e.date,
    text: e.text,
    mood: e.mood,
    tripId: e.tripId ? e.tripId.toString() : null,
    updatedAt: e.updatedAt.toISOString(),
  };
}
