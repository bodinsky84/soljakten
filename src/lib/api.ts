// Liten fetch-wrapper som lägger till Bearer-token automatiskt och kastar HttpError vid icke-2xx.

const TOKEN_KEY = 'soljakten_token';
const USER_KEY = 'soljakten_user';

// API_BASE: i web/PWA pratar vi same-origin (''), i Capacitor-appen mot prod-URL.
// VITE_API_BASE kan användas för att peka mot en stage/lokal backend under utveckling.
function detectApiBase(): string {
  const env = (import.meta as any).env || {};
  if (env.VITE_API_BASE) return String(env.VITE_API_BASE).replace(/\/$/, '');
  const cap = (globalThis as any).Capacitor;
  if (cap?.isNativePlatform?.()) {
    return env.VITE_PROD_API_BASE || 'https://soljakten.fly.dev';
  }
  return '';
}

export const API_BASE = detectApiBase();

function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

export interface AuthUser {
  id: number;
  email: string | null;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  isAdmin: boolean;
}

export class HttpError extends Error {
  status: number;
  body: any;
  constructor(status: number, message: string, body?: any) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const auth = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },
  getUser(): AuthUser | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  },
  set(token: string, user: AuthUser) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

type Options = RequestInit & { auth?: boolean };

export async function api<T = any>(path: string, options: Options = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const useAuth = options.auth !== false;
  if (useAuth) {
    const token = auth.getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(apiUrl(path), { ...options, headers });

  let body: any = null;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    body = await res.json().catch(() => null);
  } else {
    body = await res.text().catch(() => null);
  }

  if (!res.ok) {
    if (res.status === 401) {
      auth.clear();
    }
    const msg = (body && body.error) || res.statusText || `HTTP ${res.status}`;
    throw new HttpError(res.status, msg, body);
  }

  return body as T;
}
