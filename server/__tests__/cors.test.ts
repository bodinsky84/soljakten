import { describe, it, expect, vi } from 'vitest';
import { corsMiddleware } from '../middleware/cors.ts';
import type { Request, Response } from 'express';

function mockRes() {
  const headers: Record<string, string> = {};
  const res: any = {
    setHeader: (k: string, v: string) => { headers[k] = v; },
    status: vi.fn(function (this: any) { return this; }),
    end: vi.fn(),
    _headers: headers,
  };
  return res as Response & { _headers: Record<string, string> };
}

describe('cors middleware', () => {
  it('släpper igenom Capacitor-origin', () => {
    const req = { headers: { origin: 'capacitor://localhost' }, method: 'GET' } as unknown as Request;
    const res = mockRes();
    const next = vi.fn();
    corsMiddleware(req, res, next);
    expect((res as any)._headers['Access-Control-Allow-Origin']).toBe('capacitor://localhost');
    expect(next).toHaveBeenCalled();
  });

  it('returnerar 204 på preflight OPTIONS', () => {
    const req = { headers: { origin: 'capacitor://localhost' }, method: 'OPTIONS' } as unknown as Request;
    const res = mockRes();
    const next = vi.fn();
    corsMiddleware(req, res, next);
    expect((res as any).status).toHaveBeenCalledWith(204);
    expect(next).not.toHaveBeenCalled();
  });

  it('sätter inte CORS-header för okänd origin', () => {
    const req = { headers: { origin: 'https://evil.example' }, method: 'GET' } as unknown as Request;
    const res = mockRes();
    const next = vi.fn();
    corsMiddleware(req, res, next);
    expect((res as any)._headers['Access-Control-Allow-Origin']).toBeUndefined();
    expect(next).toHaveBeenCalled();
  });

  it('skickar vidare requests utan origin (server-to-server)', () => {
    const req = { headers: {}, method: 'GET' } as unknown as Request;
    const res = mockRes();
    const next = vi.fn();
    corsMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('sätter Vary, Credentials och Methods för tillåten origin', () => {
    const req = { headers: { origin: 'capacitor://localhost' }, method: 'GET' } as unknown as Request;
    const res = mockRes();
    corsMiddleware(req, res, vi.fn());
    const h = (res as any)._headers;
    expect(h['Vary']).toBe('Origin');
    expect(h['Access-Control-Allow-Credentials']).toBe('true');
    expect(h['Access-Control-Allow-Methods']).toContain('POST');
    expect(h['Access-Control-Allow-Methods']).toContain('OPTIONS');
    expect(h['Access-Control-Max-Age']).toBe('86400');
  });

  it('reflekterar Access-Control-Request-Headers när angiven', () => {
    const req = {
      headers: {
        origin: 'capacitor://localhost',
        'access-control-request-headers': 'X-Custom, Authorization',
      },
      method: 'OPTIONS',
    } as unknown as Request;
    const res = mockRes();
    corsMiddleware(req, res, vi.fn());
    expect((res as any)._headers['Access-Control-Allow-Headers']).toBe('X-Custom, Authorization');
  });

  it('default-fallback för Allow-Headers när request inte specificerar', () => {
    const req = { headers: { origin: 'capacitor://localhost' }, method: 'GET' } as unknown as Request;
    const res = mockRes();
    corsMiddleware(req, res, vi.fn());
    expect((res as any)._headers['Access-Control-Allow-Headers']).toBe('Authorization, Content-Type');
  });

  it('tillåter ionic://localhost (iOS WebView)', () => {
    const req = { headers: { origin: 'ionic://localhost' }, method: 'GET' } as unknown as Request;
    const res = mockRes();
    corsMiddleware(req, res, vi.fn());
    expect((res as any)._headers['Access-Control-Allow-Origin']).toBe('ionic://localhost');
  });
});
