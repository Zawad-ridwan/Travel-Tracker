import { Router } from 'express';
import { directionsSchema, type RouteResponse } from '@tt/shared';
import { parse } from '../lib/validate';
import { requireAuth } from '../middleware/auth';
import { routesLimiter } from '../middleware/security';
import { route } from '../services/directions';

/** Routes between stops. Logged-in users only, to protect the free routing quota. */
export const directionsRouter = Router();

/** POST /api/directions { profile: 'walk' | 'cycle' | 'drive', points: [{ lat, lng }, …] } */
directionsRouter.post('/', requireAuth, routesLimiter, async (req, res) => {
  const body: RouteResponse = await route(parse(directionsSchema, req.body));
  res.json(body);
});
