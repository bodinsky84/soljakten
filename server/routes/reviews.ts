import { Router } from 'express';
import { z } from 'zod';
import db from '../db/index.ts';
import { requireUser } from '../middleware/auth.ts';
import { validate } from '../middleware/validate.ts';

const router = Router();

const upsertSchema = z.object({
  placeId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(2000).optional(),
});

const placeParam = z.object({ placeId: z.coerce.number().int().positive() });

router.get('/place/:placeId', validate(placeParam, 'params'), (req, res) => {
  const { placeId } = req.params as unknown as z.infer<typeof placeParam>;
  const rows = db.prepare(`
    SELECT r.id, r.rating, r.comment, r.created_at, r.updated_at,
           u.id AS user_id, u.username, u.display_name
    FROM reviews r
    JOIN users u ON u.id = r.user_id
    WHERE r.place_id = ?
    ORDER BY r.created_at DESC
    LIMIT 200
  `).all(placeId);

  const summary = db.prepare(
    'SELECT avg_rating, rating_count FROM places WHERE id = ?'
  ).get(placeId) as { avg_rating: number; rating_count: number } | undefined;

  res.json({
    placeId,
    avgRating: summary?.avg_rating ?? 0,
    ratingCount: summary?.rating_count ?? 0,
    reviews: rows,
  });
});

router.post('/', requireUser, validate(upsertSchema), (req, res) => {
  const { placeId, rating, comment } = req.body as z.infer<typeof upsertSchema>;
  const userId = req.user!.id;

  const placeExists = db.prepare('SELECT 1 FROM places WHERE id = ?').get(placeId);
  if (!placeExists) return res.status(404).json({ error: 'Plats finns inte' });

  db.prepare(`
    INSERT INTO reviews (place_id, user_id, rating, comment, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(place_id, user_id) DO UPDATE SET
      rating = excluded.rating,
      comment = excluded.comment,
      updated_at = CURRENT_TIMESTAMP
  `).run(placeId, userId, rating, comment ?? null);

  const updated = db.prepare(
    'SELECT avg_rating, rating_count FROM places WHERE id = ?'
  ).get(placeId) as { avg_rating: number; rating_count: number };

  res.json({ ok: true, avgRating: updated.avg_rating, ratingCount: updated.rating_count });
});

router.delete('/place/:placeId', requireUser, validate(placeParam, 'params'), (req, res) => {
  const { placeId } = req.params as unknown as z.infer<typeof placeParam>;
  db.prepare('DELETE FROM reviews WHERE user_id = ? AND place_id = ?').run(req.user!.id, placeId);

  const updated = db.prepare(
    'SELECT avg_rating, rating_count FROM places WHERE id = ?'
  ).get(placeId) as { avg_rating: number; rating_count: number } | undefined;

  res.json({
    ok: true,
    avgRating: updated?.avg_rating ?? 0,
    ratingCount: updated?.rating_count ?? 0,
  });
});

router.get('/mine', requireUser, (req, res) => {
  const rows = db.prepare(`
    SELECT r.place_id, r.rating, r.comment, r.created_at, r.updated_at,
           p.name AS place_name, p.type AS place_type
    FROM reviews r
    JOIN places p ON p.id = r.place_id
    WHERE r.user_id = ?
    ORDER BY r.updated_at DESC
  `).all(req.user!.id);
  res.json({ reviews: rows });
});

export default router;
