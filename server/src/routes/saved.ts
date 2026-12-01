import { Router } from 'express';
import { savePlaceSchema, type SavedListResponse, type SavedPlaceResponse } from '@tt/shared';
import { toSavedPlace } from '../lib/serialize';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { HttpError } from '../middleware/errors';
import { SavedPlace } from '../models/SavedPlace';

/** The wishlist: places a traveller wants to visit some day. */
export const savedRouter = Router();

savedRouter.use(requireAuth);

const MAX_SAVED = 500;

/** GET /api/saved — newest first. */
savedRouter.get('/', async (req, res) => {
  const places = await SavedPlace.find({ userId: req.auth!.userId }).sort({ createdAt: -1 }).limit(MAX_SAVED);
  const body: SavedListResponse = { places: places.map(toSavedPlace) };
  res.json(body);
});

/** POST /api/saved — saving the same place twice just returns the first one. */
savedRouter.post('/', async (req, res) => {
  const input = parse(savePlaceSchema, req.body);
  const userId = req.auth!.userId;

  const existing = await SavedPlace.findOne({ userId, ref: input.ref });
  if (existing) {
    const body: SavedPlaceResponse = { place: toSavedPlace(existing) };
    res.json(body);
    return;
  }
  if ((await SavedPlace.countDocuments({ userId })) >= MAX_SAVED) {
    throw new HttpError(400, `Your wishlist can hold up to ${MAX_SAVED} places`, 'LIMIT_REACHED');
  }

  const place = await SavedPlace.create({ ...input, userId });
  const body: SavedPlaceResponse = { place: toSavedPlace(place) };
  res.status(201).json(body);
});

/** DELETE /api/saved/:id */
savedRouter.delete('/:id', async (req, res) => {
  const id = req.params.id;
  if (!/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(404, 'Saved place not found', 'NOT_FOUND');
  const result = await SavedPlace.deleteOne({ _id: id, userId: req.auth!.userId });
  if (result.deletedCount === 0) throw new HttpError(404, 'Saved place not found', 'NOT_FOUND');
  res.json({ message: 'Removed from your wishlist' });
});
