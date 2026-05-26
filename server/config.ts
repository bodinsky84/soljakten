import { config as loadEnv } from 'dotenv';
import { z } from 'zod';
import path from 'path';
import crypto from 'crypto';

loadEnv({ path: path.join(process.cwd(), '.env.local') });
loadEnv({ path: path.join(process.cwd(), '.env') });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID saknas — Google Sign-In avstängd.').optional(),
  GOOGLE_MAPS_PLATFORM_KEY: z.string().optional(),
  TICKETMASTER_API_KEY: z.string().optional(),
  JWT_SECRET: z.string().min(32).optional(),
  ADMIN_EMAIL: z.string().email().optional().or(z.literal('')),
  // Komma-separerad lista över origins som tillåts via CORS (utöver Capacitor-default).
  // Exempel: "https://soljakten.fly.dev,https://app.soljakten.local"
  CORS_ALLOWED_ORIGINS: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Ogiltig miljökonfiguration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

if (!env.JWT_SECRET) {
  if (env.NODE_ENV === 'production') {
    console.error('JWT_SECRET måste sättas i production.');
    process.exit(1);
  }
  const generated = crypto.randomBytes(64).toString('hex');
  console.warn('[config] JWT_SECRET saknas i development — genererar engångsnyckel. Alla utloggas vid omstart.');
  (env as any).JWT_SECRET = generated;
}

export const config = {
  ...env,
  JWT_SECRET: env.JWT_SECRET as string,
  isProd: env.NODE_ENV === 'production',
  isDev: env.NODE_ENV === 'development',
  isTest: env.NODE_ENV === 'test',
};

export type Config = typeof config;
