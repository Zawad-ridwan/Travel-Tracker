import { z } from 'zod';
import { EXPERIENCE_GROUP_IDS, NEARBY_CATEGORY_IDS, ROUTE_PROFILE_IDS, SAVED_KINDS } from '../places';
import { countryCodeSchema } from './profile';

export const latSchema = z.number().min(-90).max(90);
export const lngSchema = z.number().min(-180).max(180);

/** Coordinates in a query string (?lat=..&lng=..). */
export const coordsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

/** GET /api/places/search?q= */
export const placeSearchQuerySchema = z.object({
  q: z.string().trim().min(2, 'Type at least 2 letters').max(80),
});

/** GET /api/places/nearby?lat=&lng=&category= */
export const nearbyQuerySchema = coordsQuerySchema.extend({
  category: z.enum(NEARBY_CATEGORY_IDS),
});

/** GET /api/places/:id/experiences?group=food */
export const experiencesQuerySchema = z.object({
  group: z.enum(EXPERIENCE_GROUP_IDS).default('food'),
});

/** POST /api/directions */
export const directionsSchema = z
  .object({
    profile: z.enum(ROUTE_PROFILE_IDS),
    points: z
      .array(z.object({ lat: latSchema, lng: lngSchema }))
      .min(2, 'Add at least 2 places with a location')
      .max(25, 'Up to 25 stops'),
  })
  .strict();
export type DirectionsInput = z.infer<typeof directionsSchema>;

/** POST /api/saved — add a place to the wishlist. */
export const savePlaceSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    kind: z.enum(SAVED_KINDS),
    lat: latSchema,
    lng: lngSchema,
    countryCode: countryCodeSchema.nullable().default(null),
    ref: z.string().trim().min(1).max(80),
    link: z
      .string()
      .max(200)
      .regex(/^\/[\w\-/]*$/, 'Must be a page in the app')
      .nullable()
      .default(null),
  })
  .strict();
export type SavePlaceInput = z.input<typeof savePlaceSchema>;

/** PUT /api/users/me/countries/:code — mark a country on the scratch map. */
export const countryStatusSchema = z
  .object({ status: z.enum(['visited', 'wishlist', 'none']) })
  .strict();
export type CountryStatusInput = z.infer<typeof countryStatusSchema>;
