import { Router } from 'express';
import { z } from 'zod';
import db from '../db/index.ts';
import { requireUser } from '../middleware/auth.ts';
import { validate } from '../middleware/validate.ts';

const router = Router();

router.use(requireUser);

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM user_favorites WHERE user_id = ?').all(req.user!.id) as any[];
  res.json({
    favorites: rows.map((r) => r.place_id),
    details: rows.map((r) => ({
      placeId: r.place_id,
      tags: r.tags ? JSON.parse(r.tags) : [],
      notes: r.notes ?? '',
    })),
  });
});

const upsertSchema = z.object({
  placeId: z.number().int().positive(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  notes: z.string().max(2000).optional(),
});

router.post('/', validate(upsertSchema), (req, res) => {
  const { placeId, tags, notes } = req.body as z.infer<typeof upsertSchema>;
  db.prepare(
    `INSERT INTO user_favorites (user_id, place_id, tags, notes) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, place_id) DO UPDATE SET tags = excluded.tags, notes = excluded.notes`,
  ).run(req.user!.id, placeId, JSON.stringify(tags ?? []), notes ?? '');
  res.json({ ok: true });
});

const syncSchema = z.object({ favorites: z.array(z.number().int().positive()).max(2000) });

router.post('/sync', validate(syncSchema), (req, res) => {
  const { favorites } = req.body as z.infer<typeof syncSchema>;
  const tx = db.transaction(() => {
    const existing = db.prepare('SELECT place_id FROM user_favorites WHERE user_id = ?').all(req.user!.id) as any[];
    const existingIds = existing.map((r) => r.place_id);
    const toAdd = favorites.filter((id) => !existingIds.includes(id));
    const toRemove = existingIds.filter((id) => !favorites.includes(id));
    const ins = db.prepare('INSERT INTO user_favorites (user_id, place_id) VALUES (?, ?)');
    const del = db.prepare('DELETE FROM user_favorites WHERE user_id = ? AND place_id = ?');
    for (const id of toAdd) ins.run(req.user!.id, id);
    for (const id of toRemove) del.run(req.user!.id, id);
  });
  tx();
  res.json({ ok: true });
});

const deleteSchema = z.object({ placeId: z.coerce.number().int().positive() });

router.delete('/:placeId', validate(deleteSchema, 'params'), (req, res) => {
  const { placeId } = req.params as unknown as z.infer<typeof deleteSchema>;
  db.prepare('DELETE FROM user_favorites WHERE user_id = ? AND place_id = ?').run(req.user!.id, placeId);
  res.json({ ok: true });
});

export default router;
