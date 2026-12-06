import { Router } from 'express';
import {
  coordsQuerySchema,
  experiencesQuerySchema,
  findDestination,
  nearbyQuerySchema,
  placeSearchQuerySchema,
  type DestinationResponse,
  type ExperienceGroupResponse,
  type FeedResponse,
  type NearbyResponse,
  type PlaceSearchResponse,
  type WeatherResponse,
} from '@tt/shared';
import { parse } from '../lib/validate';
import { externalLimiter } from '../middleware/security';
import { User } from '../models/User';
import { buildFeed, type FeedProfile } from '../services/feed';
import { experiences, nearby } from '../services/overpass';
import { getPlace, searchPlaces } from '../services/places';
import { forecast } from '../services/weather';
import { nearbySights, placeSummary } from '../services/wiki';

/** Search, guides, weather and nearby places. Open to everyone; answers are cached. */
export const placesRouter = Router();

placesRouter.use(externalLimiter);

/** Browsers may reuse public answers for a while. */
const cacheFor = (minutes: number) => `public, max-age=${minutes * 60}`;

/** GET /api/places/search?q=kyoto */
placesRouter.get('/search', async (req, res) => {
  const { q } = parse(placeSearchQuerySchema, req.query);
  const body: PlaceSearchResponse = { results: await searchPlaces(q) };
  res.set('Cache-Control', cacheFor(60)).json(body);
});

/** GET /api/places/weather?lat=&lng= — now and the next 7 days. */
placesRouter.get('/weather', async (req, res) => {
  const { lat, lng } = parse(coordsQuerySchema, req.query);
  const body: WeatherResponse = await forecast(lat, lng);
  res.set('Cache-Control', cacheFor(15)).json(body);
});

/** GET /api/places/nearby?lat=&lng=&category=atm — essentials within about 1 km. */
placesRouter.get('/nearby', async (req, res) => {
  const { lat, lng, category } = parse(nearbyQuerySchema, req.query);
  const body: NearbyResponse = { places: await nearby(lat, lng, category) };
  res.set('Cache-Control', cacheFor(5)).json(body);
});

/** GET /api/places/feed — destinations for Explore, personalised for logged-in travellers. */
placesRouter.get('/feed', async (req, res) => {
  let profile: FeedProfile | null = null;
  if (req.auth) {
    const user = await User.findById(req.auth.userId);
    if (user) {
      profile = {
        travelStyles: [...user.travelStyles],
        homeCountry: user.homeCountry,
        dreamDestination: user.dreamDestination,
        visitedCountries: [...user.visitedCountries],
      };
    }
  }
  const body: FeedResponse = await buildFeed(profile);
  // The answer depends on who is logged in, so browsers must not reuse it
  res.set('Cache-Control', 'no-store').json(body);
});

/** GET /api/places/:id — a destination's guide: place, introduction and sights. */
placesRouter.get('/:id', async (req, res) => {
  const place = await getPlace(req.params.id);
  // Each part is cached on its own; a missing guide or sight list doesn't hide the rest
  const [summary, sights] = await Promise.all([
    placeSummary(place, findDestination(place.id)?.wiki).catch(() => null),
    nearbySights(place).catch(() => []),
  ]);
  const body: DestinationResponse = { place, summary, sights };
  res.set('Cache-Control', cacheFor(summary ? 60 : 5)).json(body);
});

/** GET /api/places/:id/experiences?group=food — one kind of local place (food, culture, outdoors, nightlife, shopping). */
placesRouter.get('/:id/experiences', async (req, res) => {
  const { group } = parse(experiencesQuerySchema, req.query);
  const place = await getPlace(req.params.id);
  const body: ExperienceGroupResponse = { group, places: await experiences(place.lat, place.lng, group) };
  res.set('Cache-Control', cacheFor(60)).json(body);
});
