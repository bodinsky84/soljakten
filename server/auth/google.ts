import { OAuth2Client } from 'google-auth-library';
import { config } from '../config.ts';

const client = new OAuth2Client(config.GOOGLE_CLIENT_ID);

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  if (!config.GOOGLE_CLIENT_ID) {
    throw new Error('Google Sign-In är inte konfigurerat på servern (GOOGLE_CLIENT_ID saknas).');
  }
  const ticket = await client.verifyIdToken({
    idToken,
    audience: config.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new Error('Ogiltig Google ID-token');
  }
  return {
    sub: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified === true,
    name: payload.name,
    picture: payload.picture,
  };
}
