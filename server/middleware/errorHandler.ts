import type { Request, Response, NextFunction } from 'express';
import { logger } from '../logger.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: 'Hittades inte' });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  logger.error({ err, path: req.path, method: req.method }, 'Oväntat serverfel');
  res.status(500).json({ error: 'Serverfel' });
}
