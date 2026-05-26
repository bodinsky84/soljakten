import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.ts';
import { aiLimiter } from '../middleware/rateLimit.ts';
import { checkQuota, recordUsage, getRouteSuggestion, getPlaceTip, getDailySunTip } from '../services/recommend.ts';

const router = Router();

router.use(aiLimiter);

function quotaWrap(endpoint: string, handler: (req: any, res: any, next: any) => Promise<any>) {
  return async (req: any, res: any, next: any) => {
    const ip = req.ip ?? null;
    const userId = req.user?.id ?? null;
    try {
      checkQuota(userId, ip);
      await handler(req, res, next);
      recordUsage(endpoint, userId, ip);
    } catch (err) {
      next(err);
    }
  };
}

const routeSchema = z.object({
  startLocation: z.string().min(1).max(120),
  preferences: z.string().min(1).max(500),
  category: z.string().max(40).default('Camping'),
});

router.post('/route', validate(routeSchema), quotaWrap('route', async (req, res) => {
  const { startLocation, preferences, category } = req.body;
  const suggestion = await getRouteSuggestion(startLocation, preferences, category);
  res.json(suggestion);
}));

const tipSchema = z.object({
  placeName: z.string().min(1).max(120),
  type: z.string().max(40),
  description: z.string().max(1000).default(''),
});

router.post('/tip', validate(tipSchema), quotaWrap('tip', async (req, res) => {
  const { placeName, type, description } = req.body;
  const text = await getPlaceTip(placeName, type, description);
  res.json({ text });
}));

const dailySchema = z.object({
  userLocation: z.tuple([z.number(), z.number()]).nullable().optional(),
});

router.post('/daily', validate(dailySchema), quotaWrap('daily', async (req, res) => {
  const { userLocation } = req.body as { userLocation: [number, number] | null | undefined };
  const text = await getDailySunTip(userLocation ?? null);
  res.json({ text });
}));

export default router;
