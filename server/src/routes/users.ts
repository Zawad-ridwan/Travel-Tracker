import { Router } from 'express';
import multer from 'multer';
import { Types } from 'mongoose';
import {
  changePasswordSchema,
  COUNTRY_CODES,
  countryStatusSchema,
  deleteAccountSchema,
  onboardingSchema,
  updateProfileSchema,
  XP_REWARDS,
  type MessageResponse,
  type UserResponse,
} from '@tt/shared';
import { deleteImage, detectImageType, uploadAvatar } from '../lib/cloudinary';
import { clearAuthCookies } from '../lib/cookies';
import { toPublicUser } from '../lib/serialize';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errors';
import { Session } from '../models/Session';
import { Token } from '../models/Token';
import { CheckIn } from '../models/CheckIn';
import { JournalEntry } from '../models/JournalEntry';
import { SavedPlace } from '../models/SavedPlace';
import { Trip } from '../models/Trip';
import { User } from '../models/User';
import { checkPassword, hashPassword } from '../services/auth';

export const usersRouter = Router();

usersRouter.use(requireAuth);

/** Loads the logged-in user or fails with 401 (e.g. the account was deleted on another device). */
async function currentUser(userId: string, withSecrets = false) {
  const query = User.findById(userId);
  if (withSecrets) query.select('+passwordHash +avatarPublicId');
  const user = await query;
  if (!user) throw new HttpError(401, 'Please log in to continue', 'UNAUTHENTICATED');
  return user;
}

/** PATCH /api/users/me — update profile fields. Send only what changed. */
usersRouter.patch('/me', async (req, res) => {
  const changes = parse(updateProfileSchema, req.body);
  const user = await currentUser(req.auth!.userId);
  user.set(changes);
  await user.save();
  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/** POST /api/users/me/onboarding — answers from the welcome quiz. */
usersRouter.post('/me/onboarding', async (req, res) => {
  const answers = parse(onboardingSchema, req.body);
  const user = await currentUser(req.auth!.userId);

  user.set(answers);
  if (!user.onboardingCompleted) {
    user.onboardingCompleted = true;
    user.xp += XP_REWARDS.completeOnboarding;
  }
  await user.save();

  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/**
 * PUT /api/users/me/countries/:code — mark a country on the scratch map:
 * "visited" (been there), "wishlist" (want to go) or "none".
 */
usersRouter.put('/me/countries/:code', async (req, res) => {
  const code = req.params.code.toUpperCase();
  if (!COUNTRY_CODES.includes(code)) {
    throw new HttpError(404, 'Unknown country', 'NOT_FOUND');
  }
  const { status } = parse(countryStatusSchema, req.body);
  const user = await currentUser(req.auth!.userId);

  const without = (list: string[]) => list.filter((c) => c !== code);
  user.visitedCountries = status === 'visited' ? [...without(user.visitedCountries), code] : without(user.visitedCountries);
  user.wishlistCountries =
    status === 'wishlist' ? [...without(user.wishlistCountries), code] : without(user.wishlistCountries);
  await user.save();

  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/* ---------------- Profile photo ---------------- */

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

/** POST /api/users/me/avatar — multipart form with one "avatar" file (JPEG, PNG or WebP, 2 MB max). */
usersRouter.post('/me/avatar', upload.single('avatar'), async (req, res) => {
  if (!req.file) {
    throw new HttpError(400, 'Choose a photo to upload', 'NO_FILE');
  }
  const type = detectImageType(req.file.buffer);
  if (!type) {
    throw new HttpError(400, 'Use a JPEG, PNG or WebP photo', 'BAD_FILE_TYPE');
  }

  const user = await currentUser(req.auth!.userId);
  const { url, publicId } = await uploadAvatar(user.id as string, req.file.buffer, `image/${type}`);
  user.avatarUrl = url;
  user.avatarPublicId = publicId;
  await user.save();

  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/** DELETE /api/users/me/avatar */
usersRouter.delete('/me/avatar', async (req, res) => {
  const user = await currentUser(req.auth!.userId, true);
  if (user.avatarPublicId) await deleteImage(user.avatarPublicId);
  user.avatarUrl = null;
  user.avatarPublicId = null;
  await user.save();
  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/* ---------------- Account ---------------- */

/** POST /api/users/me/password — change password and log out all other devices. */
usersRouter.post('/me/password', async (req, res) => {
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);
  const user = await currentUser(req.auth!.userId, true);
  const firstPassword = !user.passwordHash;

  // People who joined with Google set their first password without a current one
  if (!firstPassword) {
    if (!currentPassword) {
      throw new HttpError(400, 'Enter your current password', 'VALIDATION_ERROR', {
        currentPassword: ['Enter your current password'],
      });
    }
    if (!(await checkPassword(currentPassword, user.passwordHash))) {
      throw new HttpError(400, 'Your current password is not right', 'WRONG_PASSWORD', {
        currentPassword: ['This is not your current password'],
      });
    }
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordSet = true;
  await user.save();
  await Session.deleteMany({
    userId: user._id,
    _id: { $ne: new Types.ObjectId(req.auth!.sessionId) },
  });

  const body: MessageResponse = {
    message: firstPassword
      ? 'Password set. You can now log in with your email too.'
      : 'Password changed. Other devices were logged out.',
  };
  res.json(body);
});

/** DELETE /api/users/me — permanently delete the account and everything linked to it. */
usersRouter.delete('/me', async (req, res) => {
  const { password, confirmEmail } = parse(deleteAccountSchema, req.body);
  const user = await currentUser(req.auth!.userId, true);

  if (user.passwordHash) {
    if (!password || !(await checkPassword(password, user.passwordHash))) {
      throw new HttpError(400, 'That password is not right', 'WRONG_PASSWORD', {
        password: ['That password is not right'],
      });
    }
  } else if (confirmEmail.toLowerCase() !== user.email) {
    // Google-only accounts confirm by typing their email address
    throw new HttpError(400, 'Type your email address exactly to confirm', 'WRONG_CONFIRMATION', {
      confirmEmail: ['Type your email address exactly to confirm'],
    });
  }

  if (user.avatarPublicId) await deleteImage(user.avatarPublicId);
  const photos = await CheckIn.find({ userId: user._id }).select('photos.publicId').lean();
  await Promise.all(photos.flatMap((c) => c.photos.map((p) => deleteImage(p.publicId))));
  await Promise.all([
    CheckIn.deleteMany({ userId: user._id }),
    JournalEntry.deleteMany({ userId: user._id }),
    Session.deleteMany({ userId: user._id }),
    Token.deleteMany({ userId: user._id }),
    Trip.deleteMany({ ownerId: user._id }),
    SavedPlace.deleteMany({ userId: user._id }),
  ]);
  await user.deleteOne();
  clearAuthCookies(res);

  const body: MessageResponse = { message: 'Your account has been deleted' };
  res.json(body);
});
