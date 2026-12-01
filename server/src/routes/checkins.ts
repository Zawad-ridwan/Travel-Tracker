import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { Types } from 'mongoose';
import {
  coordsQuerySchema,
  createCheckInSchema,
  distanceMeters,
  emissionsKg,
  JOURNEY_XP,
  updateCheckInSchema,
  type CheckInListResponse,
  type CheckInResponse,
  type LocateResponse,
  type Rewards,
} from '@tt/shared';
import { deleteImage, detectImageType, uploadCheckInPhoto } from '../lib/cloudinary';
import { toCheckIn, toPublicUser } from '../lib/serialize';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errors';
import { externalLimiter } from '../middleware/security';
import { CheckIn, type CheckInDocument } from '../models/CheckIn';
import { Trip } from '../models/Trip';
import { User, type UserDocument } from '../models/User';
import { emptyRewards, evaluate } from '../services/progress';
import { locate } from '../services/reverseGeocode';

/** Check-ins: "I'm here", with how you got there, a note and photos. */
export const checkinsRouter = Router();

checkinsRouter.use(requireAuth);

const MAX_PHOTOS = 4;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

async function currentUser(req: Request): Promise<UserDocument> {
  const user = await User.findById(req.auth!.userId);
  if (!user) throw new HttpError(401, 'Please log in to continue', 'UNAUTHENTICATED');
  return user;
}

async function loadCheckIn(req: Request, id: string | string[] | undefined): Promise<CheckInDocument> {
  if (typeof id !== 'string' || !OBJECT_ID.test(id)) throw new HttpError(404, 'Check-in not found', 'NOT_FOUND');
  const checkIn = await CheckIn.findOne({ _id: id, userId: req.auth!.userId });
  if (!checkIn) throw new HttpError(404, 'Check-in not found', 'NOT_FOUND');
  return checkIn;
}

async function checkTripOwner(req: Request, tripId: string | null) {
  if (!tripId) return;
  if (!(await Trip.exists({ _id: tripId, ownerId: req.auth!.userId }))) {
    throw new HttpError(404, 'Trip not found', 'NOT_FOUND', { tripId: ['Pick one of your trips'] });
  }
}

/** The traveller's own date, sent with requests that award streak-based rewards. */
function todayOf(req: Request, fallback?: string) {
  const value = typeof req.query.today === 'string' ? req.query.today : fallback;
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : new Date().toISOString().slice(0, 10);
}

async function respond(res: Response, req: Request, checkIn: CheckInDocument, user: UserDocument, rewards: Rewards, xpBefore: number, status = 200) {
  const progress = await evaluate(user, todayOf(req, checkIn.localDate), rewards, xpBefore);
  const body: CheckInResponse = { checkIn: toCheckIn(checkIn), user: progress.user, rewards: progress.rewards };
  res.status(status).json(body);
}

/** Kilometres from the check-in before: the previous one of the same trip, or within 2 days. */
async function distanceFromPrevious(userId: string, tripId: string | null, lat: number, lng: number) {
  const filter = tripId
    ? { userId, tripId }
    : { userId, tripId: null, createdAt: { $gte: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) } };
  const previous = await CheckIn.findOne(filter).sort({ createdAt: -1 }).select('lat lng').lean();
  if (!previous) return 0;
  return Math.round(distanceMeters(previous, { lat, lng }) / 100) / 10;
}

/** GET /api/checkins?tripId= — newest first. */
checkinsRouter.get('/', async (req, res) => {
  const tripId = typeof req.query.tripId === 'string' && OBJECT_ID.test(req.query.tripId) ? req.query.tripId : null;
  const filter = tripId ? { userId: req.auth!.userId, tripId } : { userId: req.auth!.userId };
  const checkIns = await CheckIn.find(filter).sort({ createdAt: -1 }).limit(2000).lean();
  const body: CheckInListResponse = { checkIns: checkIns.map(toCheckIn) };
  res.json(body);
});

/** GET /api/checkins/locate?lat=&lng= — a name for where you are. */
checkinsRouter.get('/locate', externalLimiter, async (req, res) => {
  const { lat, lng } = parse(coordsQuerySchema, req.query);
  const body: LocateResponse = await locate(lat, lng);
  res.json(body);
});

/** POST /api/checkins — check in (+10 XP, +30 for a new country, +10 for a new city). */
checkinsRouter.post('/', async (req, res) => {
  const input = parse(createCheckInSchema, req.body);
  await checkTripOwner(req, input.tripId);
  const user = await currentUser(req);
  const xpBefore = user.xp;

  // Privacy: keep only about 1 km of precision
  const lat = user.hideExactLocations ? Math.round(input.lat * 100) / 100 : input.lat;
  const lng = user.hideExactLocations ? Math.round(input.lng * 100) / 100 : input.lng;
  const distanceKm = await distanceFromPrevious(user.id as string, input.tripId, lat, lng);

  const rewards = emptyRewards();
  const [todayCount, countryBefore, cityBefore] = await Promise.all([
    CheckIn.countDocuments({ userId: user._id, localDate: input.localDate, xpAwarded: { $gt: 0 } }),
    input.countryCode ? CheckIn.exists({ userId: user._id, countryCode: input.countryCode }) : true,
    input.city
      ? CheckIn.exists({ userId: user._id, countryCode: input.countryCode, city: new RegExp(`^${escapeRegex(input.city)}$`, 'i') })
      : true,
  ]);

  let xp = 0;
  if (todayCount < JOURNEY_XP.checkInsPerDay) {
    xp += JOURNEY_XP.checkIn;
    if (!countryBefore && input.countryCode) {
      xp += JOURNEY_XP.newCountry;
      rewards.newCountry = input.countryCode;
    }
    if (!cityBefore && input.city) {
      xp += JOURNEY_XP.newCity;
      rewards.newCity = input.city;
    }
  }

  const checkIn = await CheckIn.create({
    ...input,
    userId: user._id,
    tripId: input.tripId ? new Types.ObjectId(input.tripId) : null,
    lat,
    lng,
    distanceKm,
    co2Kg: emissionsKg(distanceKm, input.mode),
    xpAwarded: xp,
  });

  user.xp += xp;
  rewards.xp = xp;
  // A stamped country shows on the scratch map straight away
  if (input.countryCode && !user.visitedCountries.includes(input.countryCode)) {
    user.visitedCountries = [...user.visitedCountries, input.countryCode];
    user.wishlistCountries = user.wishlistCountries.filter((c) => c !== input.countryCode);
  }
  await respond(res, req, checkIn, user, rewards, xpBefore, 201);
});

/** PATCH /api/checkins/:id — rename, change the note, the transport or the trip. */
checkinsRouter.patch('/:id', async (req, res) => {
  const changes = parse(updateCheckInSchema, req.body);
  const checkIn = await loadCheckIn(req, req.params.id);
  if (changes.tripId !== undefined) await checkTripOwner(req, changes.tripId);

  const { tripId, ...rest } = changes;
  checkIn.set(rest);
  if (tripId !== undefined) checkIn.tripId = tripId ? new Types.ObjectId(tripId) : null;
  if (changes.mode) checkIn.co2Kg = emissionsKg(checkIn.distanceKm, changes.mode);
  await checkIn.save();

  const user = await currentUser(req);
  await respond(res, req, checkIn, user, emptyRewards(), user.xp);
});

/** DELETE /api/checkins/:id — also deletes its photos and takes back its XP. */
checkinsRouter.delete('/:id', async (req, res) => {
  const checkIn = await loadCheckIn(req, req.params.id);
  await Promise.all(checkIn.photos.map((p) => deleteImage(p.publicId)));
  await checkIn.deleteOne();

  const user = await currentUser(req);
  user.xp = Math.max(0, user.xp - checkIn.xpAwarded);
  await user.save();
  res.json({ user: toPublicUser(user) });
});

/** DELETE /api/checkins — privacy: delete the whole location history (badges stay). */
checkinsRouter.delete('/', async (req, res) => {
  const user = await currentUser(req);
  const all = await CheckIn.find({ userId: user._id }).select('photos xpAwarded');
  await Promise.all(all.flatMap((c) => c.photos.map((p) => deleteImage(p.publicId))));
  await CheckIn.deleteMany({ userId: user._id });
  user.xp = Math.max(0, user.xp - all.reduce((sum, c) => sum + c.xpAwarded, 0));
  await user.save();
  res.json({ user: toPublicUser(user), deleted: all.length });
});

/* ---------------- Photos ---------------- */

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

/** POST /api/checkins/:id/photos — one JPEG, PNG or WebP (5 MB max), up to 4 per check-in (+5 XP each). */
checkinsRouter.post('/:id/photos', upload.single('photo'), async (req, res) => {
  const checkIn = await loadCheckIn(req, req.params.id);
  if (!req.file) throw new HttpError(400, 'Choose a photo to upload', 'NO_FILE');
  const type = detectImageType(req.file.buffer);
  if (!type) throw new HttpError(400, 'Use a JPEG, PNG or WebP photo', 'BAD_FILE_TYPE');
  if (checkIn.photos.length >= MAX_PHOTOS) {
    throw new HttpError(400, `A check-in can have up to ${MAX_PHOTOS} photos`, 'LIMIT_REACHED');
  }

  const user = await currentUser(req);
  const xpBefore = user.xp;
  const { url, publicId } = await uploadCheckInPhoto(user.id as string, req.file.buffer, `image/${type}`);
  checkIn.photos.push({ url, publicId });
  checkIn.xpAwarded += JOURNEY_XP.photo;
  await checkIn.save();

  user.xp += JOURNEY_XP.photo;
  const rewards = { ...emptyRewards(), xp: JOURNEY_XP.photo };
  await respond(res, req, checkIn, user, rewards, xpBefore, 201);
});

/** DELETE /api/checkins/:id/photos/:photoId */
checkinsRouter.delete('/:id/photos/:photoId', async (req, res) => {
  const checkIn = await loadCheckIn(req, req.params.id);
  const photoId = req.params.photoId;
  const photo = OBJECT_ID.test(photoId) ? checkIn.photos.id(photoId) : null;
  if (!photo) throw new HttpError(404, 'Photo not found', 'NOT_FOUND');

  await deleteImage(photo.publicId);
  checkIn.photos.pull(photo._id);
  checkIn.xpAwarded = Math.max(0, checkIn.xpAwarded - JOURNEY_XP.photo);
  await checkIn.save();

  const user = await currentUser(req);
  user.xp = Math.max(0, user.xp - JOURNEY_XP.photo);
  await respond(res, req, checkIn, user, emptyRewards(), user.xp);
});

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
