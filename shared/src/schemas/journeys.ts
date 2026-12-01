import { z } from 'zod';
import { JOURNAL_MOODS, TRANSPORT_MODE_IDS } from '../journeys';
import { isoDateSchema, timeSchema } from './trips';
import { latSchema, lngSchema } from './places';
import { countryCodeSchema } from './profile';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Unknown trip');

const placeNameSchema = z.string().trim().min(1, 'Name this place').max(120, 'Use 120 characters or fewer');

/** POST /api/checkins */
export const createCheckInSchema = z
  .object({
    lat: latSchema,
    lng: lngSchema,
    placeName: placeNameSchema,
    city: z.string().trim().max(80).default(''),
    countryCode: countryCodeSchema.nullable().default(null),
    note: z.string().trim().max(1000, 'Use 1000 characters or fewer').default(''),
    mode: z.enum(TRANSPORT_MODE_IDS).default('walk'),
    tripId: objectId.nullable().default(null),
    /** The traveller's own date and time (for "night owl" and streaks). */
    localDate: isoDateSchema,
    localTime: timeSchema,
  })
  .strict();
export type CreateCheckInInput = z.input<typeof createCheckInSchema>;

/** PATCH /api/checkins/:id */
export const updateCheckInSchema = z
  .object({
    placeName: placeNameSchema,
    note: z.string().trim().max(1000, 'Use 1000 characters or fewer'),
    mode: z.enum(TRANSPORT_MODE_IDS),
    tripId: objectId.nullable(),
  })
  .partial()
  .strict();
export type UpdateCheckInInput = z.infer<typeof updateCheckInSchema>;

/** PUT /api/journal/:date */
export const journalEntrySchema = z
  .object({
    text: z.string().trim().min(1, 'Write a few words').max(5000, 'Use 5000 characters or fewer'),
    mood: z.enum(JOURNAL_MOODS).default('😀'),
    tripId: objectId.nullable().default(null),
  })
  .strict();
export type JournalEntryInput = z.input<typeof journalEntrySchema>;

/** Query strings that pass the traveller's own date (?today=YYYY-MM-DD). */
export const todayQuerySchema = z.object({ today: isoDateSchema });

/** POST /api/progress/practice — phrases practised today. */
export const practiceSchema = z.object({ date: isoDateSchema }).strict();
