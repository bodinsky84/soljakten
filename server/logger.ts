import pino from 'pino';
import { config } from './config.ts';

export const logger = pino({
  level: config.isProd ? 'info' : 'debug',
  transport: config.isDev
    ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } }
    : undefined,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.JWT_SECRET',
    ],
    censor: '[REDACTED]',
  },
});
