import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.ts';
import { logger } from './logger.ts';
import db from './db/index.ts';
import { seedIfEmpty } from './db/seed.ts';
import { maybeBootstrapOsm } from './services/osm-bootstrap.ts';
import { attachUser } from './middleware/auth.ts';
import { generalLimiter } from './middleware/rateLimit.ts';
import { errorHandler, notFound } from './middleware/errorHandler.ts';
import { corsMiddleware } from './middleware/cors.ts';

import authRoutes from './routes/auth.ts';
import placesRoutes from './routes/places.ts';
import favoritesRoutes from './routes/favorites.ts';
import userRoutesRoutes from './routes/routes.ts';
import aiRoutes from './routes/ai.ts';
import eventsRoutes from './routes/events.ts';
import adminRoutes from './routes/admin.ts';
import accountRoutes from './routes/account.ts';
import reviewsRoutes from './routes/reviews.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

async function bootstrap() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const cspDirectives = {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com', 'https://maps.googleapis.com'],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
    imgSrc: ["'self'", 'data:', 'blob:', 'https:', 'http:'],
    connectSrc: [
      "'self'",
      'https://api.open-meteo.com',
      'https://accounts.google.com',
      'https://oauth2.googleapis.com',
      'https://maps.googleapis.com',
      'https://app.ticketmaster.com',
    ],
    frameSrc: ["'self'", 'https://accounts.google.com'],
    workerSrc: ["'self'", 'blob:'],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
  };

  app.use(
    helmet({
      contentSecurityPolicy: config.isProd
        ? { useDefaults: true, directives: cspDirectives }
        : false, // Vite HMR i dev kräver mer permissiv CSP — slå på i prod
      crossOriginEmbedderPolicy: false,
    }),
  );

  // CORS för Capacitor-app (mobil) — måste köras före rate-limit så preflight OPTIONS inte counts.
  app.use(corsMiddleware);
  app.use(express.json({ limit: '300kb' }));
  app.use(cookieParser());
  app.use(generalLimiter);
  app.use(attachUser);

  // Health-checks (för Fly/Render).
  //   /healthz  → liveness: processen lever. Aldrig 5xx — då dödar Fly podden i onödan.
  //   /readyz   → readiness: DB svarar. 503 om DB nere → Fly slutar dirigera trafik.
  app.get('/healthz', (_req, res) => res.json({ ok: true, uptime: process.uptime() }));
  app.get('/readyz', (_req, res) => {
    try {
      const row = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
      if (row?.ok !== 1) throw new Error('db unhealthy');
      res.json({ ok: true });
    } catch (err) {
      logger.warn({ err }, 'readyz failed');
      res.status(503).json({ ok: false });
    }
  });

  // API-routes
  app.use('/api/auth', authRoutes);
  app.use('/api/places', placesRoutes);
  app.use('/api/favorites', favoritesRoutes);
  app.use('/api/routes', userRoutesRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/events', eventsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/reviews', reviewsRoutes);

  // Frontend — Vite middleware i dev, statisk dist i prod
  if (config.isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: projectRoot,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(projectRoot, 'dist');
    app.use(express.static(distDir, { index: false, maxAge: '7d' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use('/api/*', notFound);
  app.use(errorHandler);

  // Seed + start
  seedIfEmpty();

  const server = app.listen(config.PORT, () => {
    logger.info({ port: config.PORT, env: config.NODE_ENV }, 'Soljakten startad');
    // Fire-and-forget — kör efter listen() så health-checks svarar direkt
    maybeBootstrapOsm();
  });

  // Graceful shutdown — viktigt för Fly/Render SIGTERM
  function shutdown(signal: string) {
    logger.info({ signal }, 'Stänger ner...');
    server.close(() => {
      try { db.close(); } catch {}
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Bootstrap-fel');
  process.exit(1);
});
