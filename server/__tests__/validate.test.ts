import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import { validate } from '../middleware/validate.ts';

function mockRes() {
  const state: { status?: number; body?: unknown } = {};
  const res: any = {
    status: vi.fn(function (this: any, code: number) { state.status = code; return this; }),
    json: vi.fn(function (this: any, body: unknown) { state.body = body; return this; }),
    _state: state,
  };
  return res as Response & { _state: typeof state };
}

describe('validate middleware', () => {
  const schema = z.object({
    email: z.string().email(),
    age: z.number().int().min(0),
  });

  it('släpper igenom giltig body och anropar next', () => {
    const req = { body: { email: 'a@b.se', age: 30 } } as unknown as Request;
    const res = mockRes();
    const next = vi.fn() as NextFunction;
    validate(schema)(req, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect((res as any)._state.status).toBeUndefined();
  });

  it('returnerar 400 med fältfel för ogiltig body', () => {
    const req = { body: { email: 'inte-en-email', age: -1 } } as unknown as Request;
    const res = mockRes();
    const next = vi.fn() as NextFunction;
    validate(schema)(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect((res as any)._state.status).toBe(400);
    const body = (res as any)._state.body as { error: string; details: Record<string, string[]> };
    expect(body.error).toBe('Ogiltig indata');
    expect(body.details.email).toBeDefined();
    expect(body.details.age).toBeDefined();
  });

  it('coercerar och ersätter req[source] med parsed data', () => {
    const coerce = z.object({ n: z.coerce.number() });
    const req = { body: { n: '42' } } as unknown as Request;
    const res = mockRes();
    const next = vi.fn() as NextFunction;
    validate(coerce)(req, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect((req as any).body.n).toBe(42);
  });

  it('validerar query-source när source = "query"', () => {
    const querySchema = z.object({ q: z.string().min(1) });
    const req = { query: { q: '' } } as unknown as Request;
    const res = mockRes();
    const next = vi.fn() as NextFunction;
    validate(querySchema, 'query')(req, res, next);
    expect((res as any)._state.status).toBe(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('validerar params-source när source = "params"', () => {
    const paramsSchema = z.object({ id: z.string().uuid() });
    const req = { params: { id: 'inte-en-uuid' } } as unknown as Request;
    const res = mockRes();
    const next = vi.fn() as NextFunction;
    validate(paramsSchema, 'params')(req, res, next);
    expect((res as any)._state.status).toBe(400);
  });
});
