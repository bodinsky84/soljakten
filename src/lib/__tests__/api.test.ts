// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { auth, HttpError, api } from '../api';

describe('auth storage', () => {
  beforeEach(() => localStorage.clear());

  it('lagrar och hämtar token + user', () => {
    auth.set('tok-abc', {
      id: 1, email: 'a@b.se', username: null, displayName: 'A', avatarUrl: null, isAdmin: false,
    });
    expect(auth.getToken()).toBe('tok-abc');
    expect(auth.getUser()?.email).toBe('a@b.se');
  });

  it('clear() tömmer båda', () => {
    auth.set('x', { id: 1, email: null, username: null, displayName: null, avatarUrl: null, isAdmin: false });
    auth.clear();
    expect(auth.getToken()).toBeNull();
    expect(auth.getUser()).toBeNull();
  });

  it('returnerar null vid trasig JSON', () => {
    localStorage.setItem('soljakten_user', '{trasig');
    expect(auth.getUser()).toBeNull();
  });
});

describe('HttpError', () => {
  it('bevarar status, message, body', () => {
    const err = new HttpError(404, 'Saknas', { reason: 'gone' });
    expect(err.status).toBe(404);
    expect(err.message).toBe('Saknas');
    expect(err.body).toEqual({ reason: 'gone' });
    expect(err).toBeInstanceOf(Error);
  });
});

describe('api()', () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('lägger till Authorization-header när token finns', async () => {
    auth.set('mitt-token', { id: 1, email: null, username: null, displayName: null, avatarUrl: null, isAdmin: false });
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"ok":true}', {
      status: 200, headers: { 'content-type': 'application/json' },
    }));
    globalThis.fetch = fetchMock as any;

    await api('/api/foo');

    const callOpts = fetchMock.mock.calls[0][1];
    const headers = callOpts.headers as Headers;
    expect(headers.get('authorization')).toBe('Bearer mitt-token');
  });

  it('kastar HttpError vid 500', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('{"error":"krasch"}', {
      status: 500, headers: { 'content-type': 'application/json' },
    })) as any;

    await expect(api('/api/foo')).rejects.toMatchObject({ status: 500, message: 'krasch' });
  });

  it('rensar auth vid 401', async () => {
    auth.set('gammal', { id: 1, email: null, username: null, displayName: null, avatarUrl: null, isAdmin: false });
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('{}', {
      status: 401, headers: { 'content-type': 'application/json' },
    })) as any;

    await expect(api('/api/foo')).rejects.toBeInstanceOf(HttpError);
    expect(auth.getToken()).toBeNull();
  });
});
