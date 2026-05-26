import { Router } from 'express';
import db from '../db/index.ts';
import { requireAdmin } from '../middleware/auth.ts';

const router = Router();

router.use(requireAdmin);

router.get('/stats', (_req, res) => {
  const counts = {
    users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as any).c,
    places: (db.prepare('SELECT COUNT(*) AS c FROM places').get() as any).c,
    favorites: (db.prepare('SELECT COUNT(*) AS c FROM user_favorites').get() as any).c,
    routes: (db.prepare('SELECT COUNT(*) AS c FROM user_routes').get() as any).c,
    aiCacheRows: (db.prepare('SELECT COUNT(*) AS c FROM ai_cache').get() as any).c,
    aiCalls24h: (db.prepare("SELECT COUNT(*) AS c FROM ai_usage WHERE created_at > datetime('now','-1 day')").get() as any).c,
  };
  res.json(counts);
});

router.get('/users', (_req, res) => {
  const rows = db.prepare(
    `SELECT id, email, username, display_name, is_admin, created_at, last_login_at
     FROM users
     ORDER BY COALESCE(last_login_at, created_at) DESC
     LIMIT 200`,
  ).all();
  res.json(rows);
});

router.get('/ai-usage', (_req, res) => {
  const rows = db.prepare(
    `SELECT endpoint, COUNT(*) AS calls, COUNT(DISTINCT user_id) AS users
     FROM ai_usage
     WHERE created_at > datetime('now','-7 days')
     GROUP BY endpoint`,
  ).all();
  res.json(rows);
});

export default router;
