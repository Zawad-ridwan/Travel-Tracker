import { ecoScore, tripLength, type RecapResponse } from '@tt/shared';
import { toCheckIn } from '../lib/serialize';
import { CheckIn } from '../models/CheckIn';
import type { TripDocument } from '../models/Trip';

/** The story of one trip: where you checked in, how far, how green, what it cost and the best photos. */
export async function buildRecap(trip: TripDocument): Promise<RecapResponse> {
  const checkIns = await CheckIn.find({ userId: trip.ownerId, tripId: trip._id }).sort({ createdAt: 1 }).lean();
  // Countries stamped before this trip's first check-in, to spot the new ones
  const first = checkIns[0]?.createdAt;
  const earlierCountries = first
    ? await CheckIn.distinct('countryCode', { userId: trip.ownerId, createdAt: { $lt: first } })
    : [];

  const km = Math.round(checkIns.reduce((sum, c) => sum + (c.distanceKm ?? 0), 0) * 10) / 10;
  const co2Kg = Math.round(checkIns.reduce((sum, c) => sum + (c.co2Kg ?? 0), 0) * 10) / 10;
  const visited = [...new Set(checkIns.map((c) => c.countryCode).filter((c): c is string => Boolean(c)))];
  const countries = [...new Set([...(trip.countryCode ? [trip.countryCode] : []), ...visited])];
  const before = new Set(earlierCountries.filter(Boolean) as string[]);
  const photos = checkIns.flatMap((c) => toCheckIn(c).photos);

  return {
    trip: {
      id: trip.id as string,
      title: trip.title,
      destination: trip.destination,
      countryCode: trip.countryCode ?? null,
      startDate: trip.startDate,
      endDate: trip.endDate,
      cover: trip.cover,
      currency: trip.currency,
      budget: trip.budget,
      finishedAt: trip.finishedAt ? trip.finishedAt.toISOString() : null,
    },
    days: tripLength(trip.startDate, trip.endDate),
    checkIns: checkIns.map(toCheckIn),
    km,
    co2Kg,
    ecoScore: ecoScore(km, co2Kg),
    countries,
    cities: new Set(checkIns.map((c) => `${c.countryCode}|${(c.city || c.placeName).toLowerCase()}`)).size,
    photos: photos.slice(0, 6),
    spent: Math.round(trip.expenses.reduce((sum, e) => sum + e.convertedAmount, 0) * 100) / 100,
    plans: trip.items.length,
    newStamps: visited.filter((c) => !before.has(c)),
  };
}
