import { Router } from 'express';
import { Types } from 'mongoose';
import {
  API_PREFIX,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
  XP_REWARDS,
  type AuthProvidersResponse,
  type MessageResponse,
  type UserResponse,
} from '@tt/shared';
import { env } from '../config/env';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../lib/cookies';
import { toPublicUser } from '../lib/serialize';
import { hashToken, randomToken, REFRESH_TOKEN_TTL_MS, signAccessToken } from '../lib/tokens';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errors';
import { emailLimiter, loginLimiter, signupLimiter } from '../middleware/security';
import { Session } from '../models/Session';
import { Token } from '../models/Token';
import { User } from '../models/User';
import {
  checkPassword,
  consumeOneTimeToken,
  fakePasswordCheck,
  hashPassword,
  sendPasswordResetEmail,
  sendVerificationEmail,
  startSession,
} from '../services/auth';
import { exchangeGoogleCode, googleAuthUrl, type GoogleProfile } from '../services/google';

export const authRouter = Router();

/** POST /api/auth/signup — create an account and log in straight away. */
authRouter.post('/signup', signupLimiter, async (req, res) => {
  const { name, email, password } = parse(signupSchema, req.body);

  if (await User.exists({ email })) {
    throw new HttpError(409, 'An account with this email already exists. Try logging in.', 'EMAIL_TAKEN', {
      email: ['An account with this email already exists'],
    });
  }

  const user = await User.create({
    name,
    email,
    passwordHash: await hashPassword(password),
    lastLoginAt: new Date(),
  });

  await sendVerificationEmail(user);
  await startSession(req, res, user);

  const body: UserResponse = { user: toPublicUser(user) };
  res.status(201).json(body);
});

/** POST /api/auth/login */
authRouter.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    await fakePasswordCheck();
    throw new HttpError(401, 'Email or password is incorrect', 'INVALID_CREDENTIALS');
  }
  if (!user.passwordHash) {
    await fakePasswordCheck();
    throw new HttpError(
      401,
      'This account uses Google. Choose "Continue with Google", or use "Forgot password" to add a password.',
      'GOOGLE_ACCOUNT',
    );
  }
  if (!(await checkPassword(password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect', 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();
  await startSession(req, res, user);

  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/**
 * POST /api/auth/refresh — swaps the long-lived refresh cookie for a new access cookie.
 * The client calls this automatically when a request fails with TOKEN_EXPIRED.
 */
authRouter.post('/refresh', async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!refreshToken) {
    throw new HttpError(401, 'Please log in to continue', 'UNAUTHENTICATED');
  }

  const session = await Session.findOne({
    tokenHash: hashToken(refreshToken),
    expiresAt: { $gt: new Date() },
  });
  const user = session ? await User.findById(session.userId) : null;

  if (!session || !user) {
    clearAuthCookies(res);
    throw new HttpError(401, 'Your session has ended. Please log in again.', 'SESSION_ENDED');
  }

  // Sliding expiry: active users stay logged in
  session.lastUsedAt = new Date();
  session.expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  await session.save();

  const accessToken = signAccessToken({
    sub: user.id as string,
    role: user.role,
    sid: session.id as string,
  });
  setAuthCookies(res, accessToken, refreshToken);

  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/** POST /api/auth/logout — ends this device's session. */
authRouter.post('/logout', async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (refreshToken) {
    await Session.deleteOne({ tokenHash: hashToken(refreshToken) });
  } else if (req.auth) {
    await Session.deleteOne({ _id: new Types.ObjectId(req.auth.sessionId) });
  }
  clearAuthCookies(res);
  const body: MessageResponse = { message: 'Logged out' };
  res.json(body);
});

/** GET /api/auth/me — who is logged in? */
authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.auth!.userId);
  if (!user) {
    clearAuthCookies(res);
    throw new HttpError(401, 'Please log in to continue', 'UNAUTHENTICATED');
  }
  const body: UserResponse = { user: toPublicUser(user) };
  res.json(body);
});

/** POST /api/auth/verify-email — the link in the welcome email lands here. */
authRouter.post('/verify-email', async (req, res) => {
  const { token } = parse(verifyEmailSchema, req.body);
  const record = await consumeOneTimeToken(token, 'verify_email');
  if (!record) {
    throw new HttpError(
      400,
      'This link has expired or was already used. Log in and ask for a new one.',
      'INVALID_TOKEN',
    );
  }

  const user = await User.findById(record.userId);
  if (!user) throw new HttpError(400, 'This account no longer exists', 'INVALID_TOKEN');

  if (!user.emailVerified) {
    user.emailVerified = true;
    user.xp += XP_REWARDS.verifyEmail;
    await user.save();
  }

  const body: MessageResponse = { message: 'Email confirmed. You earned 25 XP!' };
  res.json(body);
});

/** POST /api/auth/resend-verification */
authRouter.post('/resend-verification', requireAuth, emailLimiter, async (req, res) => {
  const user = await User.findById(req.auth!.userId);
  if (!user) throw new HttpError(401, 'Please log in to continue', 'UNAUTHENTICATED');
  if (user.emailVerified) {
    throw new HttpError(400, 'Your email is already confirmed', 'ALREADY_VERIFIED');
  }
  await sendVerificationEmail(user);
  const body: MessageResponse = { message: `We sent a new link to ${user.email}` };
  res.json(body);
});

/**
 * POST /api/auth/forgot-password
 * Always gives the same answer, so nobody can use it to check who has an account.
 */
authRouter.post('/forgot-password', emailLimiter, async (req, res) => {
  const { email } = parse(forgotPasswordSchema, req.body);
  const user = await User.findOne({ email });
  if (user) await sendPasswordResetEmail(user);

  const body: MessageResponse = {
    message: 'If an account exists for that email, a reset link is on its way.',
  };
  res.json(body);
});

/** POST /api/auth/reset-password — sets a new password and logs out every device. */
authRouter.post('/reset-password', async (req, res) => {
  const { token, password } = parse(resetPasswordSchema, req.body);
  const record = await consumeOneTimeToken(token, 'reset_password');
  if (!record) {
    throw new HttpError(
      400,
      'This link has expired or was already used. Ask for a new one.',
      'INVALID_TOKEN',
    );
  }

  const user = await User.findById(record.userId);
  if (!user) throw new HttpError(400, 'This account no longer exists', 'INVALID_TOKEN');

  user.passwordHash = await hashPassword(password);
  user.passwordSet = true;
  user.emailVerified = true; // they just proved they own the inbox
  await user.save();

  await Session.deleteMany({ userId: user._id });
  await Token.deleteMany({ userId: user._id, type: 'reset_password' });
  clearAuthCookies(res);

  const body: MessageResponse = { message: 'Password changed. You can log in now.' };
  res.json(body);
});

/* ---------------- Continue with Google ---------------- */

/** GET /api/auth/providers — which ways to log in are switched on (the Google button hides without keys). */
authRouter.get('/providers', (_req, res) => {
  const body: AuthProvidersResponse = { google: env.googleEnabled };
  res.json(body);
});

/** Remembers, for 10 minutes, that this browser started a Google login (stops forged callbacks). */
const GOOGLE_STATE_COOKIE = 'tt_gs';
const googleCookie = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'lax' as const,
  path: `${API_PREFIX}/auth/google`,
};

/** Only pages on this site, e.g. "/trips" (never "//evil.com" or a full address). */
function safeNext(next: unknown) {
  return typeof next === 'string' && /^\/(?![/\\])[\w\-./?=&%]*$/.test(next) ? next : '/';
}

const appLink = (path: string) => `${env.APP_URL.replace(/\/$/, '')}${path}`;

/** GET /api/auth/google?next=/trips — sends the browser to Google's account picker. */
authRouter.get('/google', loginLimiter, (req, res) => {
  if (!env.googleEnabled) {
    return res.redirect(appLink('/login?google=off'));
  }
  const state = randomToken();
  res.cookie(GOOGLE_STATE_COOKIE, JSON.stringify({ state, next: safeNext(req.query.next) }), {
    ...googleCookie,
    maxAge: 10 * 60_000,
  });
  res.redirect(googleAuthUrl(state));
});

/** Finds the account for this Google profile: linked before, same email, or a new one. */
async function accountFor(profile: GoogleProfile) {
  const linked = await User.findOne({ googleId: profile.googleId });
  if (linked) return { user: linked, created: false };

  // Google has confirmed this email, so it is safe to link it to the existing account
  const sameEmail = await User.findOne({ email: profile.email });
  if (sameEmail) {
    sameEmail.googleId = profile.googleId;
    if (!sameEmail.emailVerified) {
      sameEmail.emailVerified = true;
      sameEmail.xp += XP_REWARDS.verifyEmail;
    }
    if (!sameEmail.avatarUrl && profile.picture) sameEmail.avatarUrl = profile.picture;
    return { user: sameEmail, created: false };
  }

  const user = new User({
    name: profile.name,
    email: profile.email,
    googleId: profile.googleId,
    passwordHash: null,
    passwordSet: false,
    emailVerified: true,
    avatarUrl: profile.picture,
    xp: XP_REWARDS.verifyEmail,
  });
  return { user, created: true };
}

/** GET /api/auth/google/callback — Google sends the person back here with a one-time code. */
authRouter.get('/google/callback', async (req, res) => {
  const fail = (reason: string) => res.redirect(appLink(`/login?google=${reason}`));

  let saved: { state?: string; next?: string } = {};
  try {
    saved = JSON.parse(String(req.cookies?.[GOOGLE_STATE_COOKIE] ?? '{}')) as typeof saved;
  } catch {
    // Treated as a missing state below
  }
  res.clearCookie(GOOGLE_STATE_COOKIE, googleCookie);

  if (!env.googleEnabled) return fail('off');
  if (req.query.error) return fail('cancelled'); // e.g. they closed the account picker
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code || !saved.state || req.query.state !== saved.state) return fail('expired');

  let profile: GoogleProfile;
  try {
    profile = await exchangeGoogleCode(code);
  } catch (err) {
    if (!env.isTest) console.error('Google sign-in failed:', err instanceof Error ? err.message : err);
    return fail('failed');
  }
  if (!profile.emailVerified) return fail('unverified');

  const { user, created } = await accountFor(profile);
  user.lastLoginAt = new Date();
  await user.save();
  await startSession(req, res, user);

  // New travellers go through onboarding; everyone else back to where they were
  res.redirect(appLink(created ? '/onboarding' : safeNext(saved.next)));
});
