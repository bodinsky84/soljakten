import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.ts';
import { getNearbyEvents } from '../services/events.ts';

const router = Router();

const querySchema = z.object({
  lat: z.coerce.number().gte(-90).lte(90),
  lon: z.coerce.number().gte(-180).lte(180),
});

router.get('/', validate(querySchema, 'query'), async (req, res) => {
  const { lat, lon } = req.query as unknown as z.infer<typeof querySchema>;
  const events = await getNearbyEvents(lat, lon);
  res.json({ events });
});

export default router;
