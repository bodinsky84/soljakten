import { Router } from 'express';
import { z } from 'zod';
import db from '../db/index.ts';
import { config } from '../config.ts';
import { signToken } from '../auth/jwt.ts';
import { verifyGoogleIdToken } from '../auth/google.ts';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import { validate } from '../middleware/validate.ts';
import { authLimiter } from '../middleware/rateLimit.ts';
import { requireUser } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errorHandler.ts';
import { logger } from '../logger.ts';

const router = Router();

interface UserRow {
  id: number;
  email: string | null;
  username: string | null;
  password_hash: string | null;
  google_sub: string | null;
  display_name: string | null;
  avatar_url: string | null;
  is_admin: number;
}

function publicUser(u: UserRow) {
  return {
    id: u.id,
    email: u.email,
    username: u.username ?? u.display_name ?? u.email,
    displayName: u.display_name,
    avatarUrl: u.avatar_url,
    isAdmin: u.is_admin === 1,
  };
}

async function issueToken(u: UserRow) {
  return signToken({ sub: String(u.id), email: u.email ?? undefined, isAdmin: u.is_admin === 1 });
}

function touchLogin(id: number) {
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(id);
}

// --- Email + lösenord (legacy/fallback) ---

const credSchema = z.object({
  username: z.string().min(3).max(64).regex(/^[a-zA-Z0-9_.-]+$/, 'Tillåtna tecken: bokstäver, siffror, . _ -'),
  password: z.string().min(8).max(128),
});

router.post('/register', authLimiter, validate(credSchema), async (req, res) => {
  const { username, password } = req.body as z.infer<typeof credSchema>;
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) throw new HttpError(409, 'Användarnamnet är upptaget');
  const hash = await hashPassword(password);
  const result = db.prepare(
    'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)',
  ).run(username, hash, username);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as UserRow;
  const token = await issueToken(user);
  touchLogin(user.id);
  res.json({ token, user: publicUser(user) });
});

router.post('/login', authLimiter, validate(credSchema), async (req, res) => {
  const { username, password } = req.body as z.infer<typeof credSchema>;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined;
  if (!user || !user.password_hash) throw new HttpError(401, 'Felaktig inloggning');
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) throw new HttpError(401, 'Felaktig inloggning');
  const token = await issueToken(user);
  touchLogin(user.id);
  res.json({ token, user: publicUser(user) });
});

// --- Google OAuth ---

const googleSchema = z.object({
  idToken: z.string().min(20),
});

router.post('/google', authLimiter, validate(googleSchema), async (req, res) => {
  const { idToken } = req.body as z.infer<typeof googleSchema>;
  const profile = await verifyGoogleIdToken(idToken);
  if (!profile.emailVerified) throw new HttpError(403, 'Google-e-post är inte verifierad');

  let user = db.prepare('SELECT * FROM users WHERE google_sub = ?').get(profile.sub) as UserRow | undefined;

  if (!user) {
    // Försök länka existerande konto via email
    user = db.prepare('SELECT * FROM users WHERE email = ?').get(profile.email) as UserRow | undefined;
    if (user) {
      db.prepare('UPDATE users SET google_sub = ?, display_name = COALESCE(display_name, ?), avatar_url = COALESCE(avatar_url, ?) WHERE id = ?')
        .run(profile.sub, profile.name ?? null, profile.picture ?? null, user.id);
    } else {
      const isAdmin = config.ADMIN_EMAIL && config.ADMIN_EMAIL.toLowerCase() === profile.email.toLowerCase() ? 1 : 0;
      const result = db.prepare(
        'INSERT INTO users (email, google_sub, display_name, avatar_url, is_admin) VALUES (?, ?, ?, ?, ?)',
      ).run(profile.email, profile.sub, profile.name ?? null, profile.picture ?? null, isAdmin);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as UserRow;
      logger.info({ userId: user.id, email: profile.email, isAdmin }, 'Ny Google-användare');
    }
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(user!.id) as UserRow;
  }

  const token = await issueToken(user);
  touchLogin(user.id);
  res.json({ token, user: publicUser(user) });
});

// --- Aktuell session ---

router.get('/me', requireUser, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as UserRow | undefined;
  if (!user) throw new HttpError(404, 'Användare saknas');
  res.json({ user: publicUser(user) });
});

router.post('/logout', (_req, res) => {
  // Stateless JWT — klienten kastar token. Endpoint finns för att klienten ska ha en explicit hook.
  res.json({ ok: true });
});

export default router;
