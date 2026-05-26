import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type TokenPayload } from '../auth/jwt.ts';

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload & { id: number };
    }
  }
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7);
  // Capacitor/native fallback: cookie
  const cookie = (req as any).cookies?.soljakten_token;
  return cookie || null;
}

export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = await verifyToken(token);
    req.user = { ...payload, id: Number(payload.sub) };
  } catch {
    // Ignorera ogiltig token — endpoints som kräver auth fångas av requireUser
  }
  next();
}

export function requireUser(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Inloggning krävs' });
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Inloggning krävs' });
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin-behörighet krävs' });
  next();
}
