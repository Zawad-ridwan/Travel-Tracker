import { useAuth } from '@/features/auth/useAuth';
import { pickNextTrip } from '@/features/trips/display';
import { useTripList } from '@/features/trips/useTrips';

/** The country a tool should start with: the next trip's, else home. */
export function useDefaultCountry() {
  const { user } = useAuth();
  const { data: trips } = useTripList();
  const next = trips ? pickNextTrip(trips) : undefined;
  return next?.countryCode ?? user?.homeCountry ?? null;
}

/** Where the next trip goes, if its destination was picked on the map. */
export function useNextTripSpot() {
  const { data: trips } = useTripList();
  const next = trips ? pickNextTrip(trips) : undefined;
  return next && next.lat !== null && next.lng !== null
    ? { name: next.destination || next.title, lat: next.lat, lng: next.lng, timezone: next.timezone }
    : null;
}
