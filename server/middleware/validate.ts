import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema, ZodTypeAny } from 'zod';

type Source = 'body' | 'query' | 'params';

export function validate(schema: ZodSchema, source: Source = 'body') {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse((req as any)[source]);
    if (!result.success) {
      return res.status(400).json({
        error: 'Ogiltig indata',
        details: result.error.flatten().fieldErrors,
      });
    }
    (req as any)[source] = result.data;
    next();
  };
}

export type Validated<T extends ZodTypeAny> = import('zod').infer<T>;
