import { Router, type Request } from 'express';
import { Types } from 'mongoose';
import {
  isValidIsoDate,
  JOURNEY_XP,
  journalEntrySchema,
  practiceSchema,
  todayQuerySchema,
  type JournalEntryResponse,
  type JournalListResponse,
  type ProgressResponse,
} from '@tt/shared';
import { toJournalEntry, toPublicUser } from '../lib/serialize';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errors';
import { JournalEntry } from '../models/JournalEntry';
import { Trip } from '../models/Trip';
import { User } from '../models/User';
import { emptyRewards, evaluate } from '../services/progress';

/** Stats, passport, badges, weekly challenges, streaks, the journal and phrase practice. */
export const progressRouter = Router();
export const journalRouter = Router();

progressRouter.use(requireAuth);
journalRouter.use(requireAuth);

async function currentUser(req: Request) {
  const user = await User.findById(req.auth!.userId);
  if (!user) throw new HttpError(401, 'Please log in to continue', 'UNAUTHENTICATED');
  return user;
}

/**
 * GET /api/progress?today=YYYY-MM-DD — everything for the Me page.
 * Also hands out badges and weekly challenges earned since last time.
 */
progressRouter.get('/', async (req, res) => {
  const { today } = parse(todayQuerySchema, req.query);
  const user = await currentUser(req);
  const body: ProgressResponse = await evaluate(user, today);
  res.json(body);
});

/** POST /api/progress/practice { date } — phrases practised today (+5 XP once a day). */
progressRouter.post('/practice', async (req, res) => {
  const { date } = parse(practiceSchema, req.body);
  const user = await currentUser(req);
  const xpBefore = user.xp;
  const rewards = emptyRewards();
  if (!user.practiceDays.includes(date)) {
    user.practiceDays = [...user.practiceDays, date].sort().slice(-400);
    user.xp += JOURNEY_XP.practice;
    rewards.xp = JOURNEY_XP.practice;
  }
  const body: ProgressResponse = await evaluate(user, date, rewards, xpBefore);
  res.json(body);
});

/* ---------------- Journal ---------------- */

function checkDate(date: string | undefined) {
  if (!date || !isValidIsoDate(date)) throw new HttpError(404, 'Journal page not found', 'NOT_FOUND');
  return date;
}

/** GET /api/journal — the latest 60 pages, newest first. */
journalRouter.get('/', async (req, res) => {
  const entries = await JournalEntry.find({ userId: req.auth!.userId }).sort({ date: -1 }).limit(60);
  const body: JournalListResponse = { entries: entries.map(toJournalEntry) };
  res.json(body);
});

/** PUT /api/journal/:date — write (or rewrite) the page for a day (+5 XP the first time). */
journalRouter.put('/:date', async (req, res) => {
  const date = checkDate(req.params.date);
  const input = parse(journalEntrySchema, req.body);
  if (input.tripId && !(await Trip.exists({ _id: input.tripId, ownerId: req.auth!.userId }))) {
    throw new HttpError(404, 'Trip not found', 'NOT_FOUND', { tripId: ['Pick one of your trips'] });
  }

  const user = await currentUser(req);
  const xpBefore = user.xp;
  const rewards = emptyRewards();
  let entry = await JournalEntry.findOne({ userId: user._id, date });
  if (!entry) {
    entry = new JournalEntry({ userId: user._id, date, xpAwarded: JOURNEY_XP.journal });
    user.xp += JOURNEY_XP.journal;
    rewards.xp = JOURNEY_XP.journal;
  }
  entry.set({ text: input.text, mood: input.mood, tripId: input.tripId ? new Types.ObjectId(input.tripId) : null });
  await entry.save();

  const progress = await evaluate(user, date, rewards, xpBefore);
  const body: JournalEntryResponse = { entry: toJournalEntry(entry), rewards: progress.rewards, user: progress.user };
  res.json(body);
});

/** DELETE /api/journal/:date */
journalRouter.delete('/:date', async (req, res) => {
  const date = checkDate(req.params.date);
  const entry = await JournalEntry.findOne({ userId: req.auth!.userId, date });
  if (!entry) throw new HttpError(404, 'Journal page not found', 'NOT_FOUND');
  await entry.deleteOne();
  const user = await currentUser(req);
  user.xp = Math.max(0, user.xp - entry.xpAwarded);
  await user.save();
  res.json({ user: toPublicUser(user) });
});
