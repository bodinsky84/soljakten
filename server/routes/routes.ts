import { Router } from 'express';
import { z } from 'zod';
import db from '../db/index.ts';
import { requireUser } from '../middleware/auth.ts';
import { validate } from '../middleware/validate.ts';
import { HttpError } from '../middleware/errorHandler.ts';

const router = Router();

router.use(requireUser);

router.get('/', (req, res) => {
  const rows = db.prepare(
    'SELECT id, title, holiday_type, route_data, created_at FROM user_routes WHERE user_id = ? ORDER BY created_at DESC',
  ).all(req.user!.id) as any[];
  res.json(rows.map((r) => ({ ...r, route_data: JSON.parse(r.route_data) })));
});

const saveSchema = z.object({
  title: z.string().min(1).max(120).default('Min Rutt'),
  holidayType: z.string().max(40).optional().default(''),
  routeData: z.unknown(),
});

router.post('/', validate(saveSchema), (req, res) => {
  const { title, holidayType, routeData } = req.body as z.infer<typeof saveSchema>;
  const data = typeof routeData === 'string' ? routeData : JSON.stringify(routeData);
  if (data.length > 200_000) throw new HttpError(413, 'Rutten är för stor');
  db.prepare(
    'INSERT INTO user_routes (user_id, title, holiday_type, route_data) VALUES (?, ?, ?, ?)',
  ).run(req.user!.id, title, holidayType, data);
  res.json({ ok: true });
});

const idSchema = z.object({ id: z.coerce.number().int().positive() });

router.delete('/:id', validate(idSchema, 'params'), (req, res) => {
  const { id } = req.params as unknown as z.infer<typeof idSchema>;
  const result = db.prepare('DELETE FROM user_routes WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  if (result.changes === 0) throw new HttpError(404, 'Rutten hittades inte');
  res.json({ ok: true });
});

export default router;
