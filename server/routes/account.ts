import { Router } from 'express';
import db from '../db/index.ts';
import { requireUser } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errorHandler.ts';
import { logger } from '../logger.ts';

const router = Router();
router.use(requireUser);

// GDPR — rätt till åtkomst & dataportabilitet
router.get('/export', (req, res) => {
  const userId = req.user!.id;
  const user = db.prepare('SELECT id, email, username, display_name, avatar_url, created_at, last_login_at FROM users WHERE id = ?').get(userId);
  if (!user) throw new HttpError(404, 'Användare saknas');

  const favorites = db.prepare(
    `SELECT f.place_id, f.tags, f.notes, f.created_at, p.name AS place_name
     FROM user_favorites f LEFT JOIN places p ON p.id = f.place_id
     WHERE f.user_id = ?`,
  ).all(userId);

  const routes = db.prepare(
    'SELECT id, title, holiday_type, route_data, created_at FROM user_routes WHERE user_id = ?',
  ).all(userId);

  const aiUsage = db.prepare(
    "SELECT endpoint, created_at FROM ai_usage WHERE user_id = ? AND created_at >= datetime('now','-30 day')",
  ).all(userId);

  const exportBundle = {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    user,
    favorites,
    routes,
    aiUsageLast30Days: aiUsage,
    notice:
      'Detta är all personlig data Soljakten lagrar om dig. Tekniska loggar (IP/HTTP) lagras separat och raderas inom 30 dagar.',
  };

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="soljakten-export-${userId}-${Date.now()}.json"`);
  res.send(JSON.stringify(exportBundle, null, 2));
});

// GDPR — rätt till radering ("right to be forgotten")
router.delete('/', (req, res) => {
  const userId = req.user!.id;
  const tx = db.transaction(() => {
    // CASCADE tar favorites + routes. ai_usage har ON DELETE SET NULL.
    const r = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    if (r.changes === 0) throw new HttpError(404, 'Användare saknas');
  });
  tx();
  logger.info({ userId }, 'Konto raderat (GDPR)');
  res.json({ ok: true, message: 'Ditt konto och all kopplad data har raderats.' });
});

export default router;
