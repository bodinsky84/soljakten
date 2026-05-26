import { SignJWT, jwtVerify } from 'jose';
import { config } from '../config.ts';

const secret = new TextEncoder().encode(config.JWT_SECRET);
const ISSUER = 'soljakten';
const AUDIENCE = 'soljakten-app';

export interface TokenPayload {
  sub: string;
  email?: string;
  isAdmin: boolean;
}

export async function signToken(payload: TokenPayload, ttl = '30d'): Promise<string> {
  return new SignJWT({ email: payload.email, isAdmin: payload.isAdmin })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(ttl)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<TokenPayload> {
  const { payload } = await jwtVerify(token, secret, { issuer: ISSUER, audience: AUDIENCE });
  if (!payload.sub) throw new Error('Token saknar sub');
  return {
    sub: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    isAdmin: payload.isAdmin === true,
  };
}
