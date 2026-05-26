import { Router } from 'express';
import db from '../db/index.ts';

const router = Router();

router.get('/', (_req, res) => {
  const places = db.prepare('SELECT * FROM places').all();
  res.json(places);
});

export default router;
