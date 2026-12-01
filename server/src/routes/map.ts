import { Router } from 'express';
import { todayIso, type MapLayersResponse } from '@tt/shared';
import { toSavedPlace } from '../lib/serialize';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errors';
import { CheckIn } from '../models/CheckIn';
import { SavedPlace } from '../models/SavedPlace';
import { Trip } from '../models/Trip';
import { User } from '../models/User';

/** Everything personal on the Map tab, in one request. */
export const mapRouter = Router();

mapRouter.use(requireAuth);

/** GET /api/map — trips, plans with a location, the wishlist and countries. */
mapRouter.get('/', async (req, res) => {
  const userId = req.auth!.userId;
  const [user, trips, saved, checkIns] = await Promise.all([
    User.findById(userId),
    Trip.find({ ownerId: userId }).select('title countryCode startDate endDate lat lng items').lean(),
    SavedPlace.find({ userId }).sort({ createdAt: -1 }).limit(500),
    CheckIn.find({ userId }).select('tripId placeName lat lng localDate').sort({ createdAt: 1 }).limit(2000).lean(),
  ]);
  if (!user) throw new HttpError(401, 'Please log in to continue', 'UNAUTHENTICATED');

  // The server's date is close enough to decide which trips have started
  const today = todayIso();
  const body: MapLayersResponse = {
    trips: trips.flatMap((t) =>
      t.lat === null || t.lat === undefined || t.lng === null || t.lng === undefined
        ? []
        : [{ id: t._id.toString(), title: t.title, countryCode: t.countryCode ?? null, lat: t.lat, lng: t.lng, startDate: t.startDate, endDate: t.endDate }],
    ),
    plans: trips.flatMap((t) =>
      (t.items ?? []).flatMap((item) =>
        item.lat === null || item.lat === undefined || item.lng === null || item.lng === undefined
          ? []
          : [
              {
                id: item._id.toString(),
                tripId: t._id.toString(),
                tripTitle: t.title,
                title: item.title,
                kind: item.kind,
                lat: item.lat,
                lng: item.lng,
                date: item.date ?? null,
              },
            ],
      ),
    ),
    saved: saved.map(toSavedPlace),
    checkIns: checkIns.map((c) => ({
      id: c._id.toString(),
      tripId: c.tripId ? c.tripId.toString() : null,
      placeName: c.placeName,
      lat: c.lat,
      lng: c.lng,
      localDate: c.localDate,
    })),
    countries: {
      visited: [...user.visitedCountries],
      wishlist: [...user.wishlistCountries],
      fromTrips: [
        ...new Set(
          trips.flatMap((t) => (t.countryCode && t.startDate <= today ? [t.countryCode] : [])),
        ),
      ],
    },
  };
  res.json(body);
});
