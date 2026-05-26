import { api, auth, AuthUser } from '../lib/api';

interface AuthResponse { token: string; user: AuthUser; }

export async function login(username: string, password: string): Promise<AuthUser> {
  const res = await api<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  auth.set(res.token, res.user);
  return res.user;
}

export async function register(username: string, password: string): Promise<AuthUser> {
  const res = await api<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  auth.set(res.token, res.user);
  return res.user;
}

export async function loginWithGoogle(idToken: string): Promise<AuthUser> {
  const res = await api<AuthResponse>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
  auth.set(res.token, res.user);
  return res.user;
}

export async function fetchMe(): Promise<AuthUser | null> {
  try {
    const { user } = await api<{ user: AuthUser }>('/api/auth/me');
    return user;
  } catch {
    return null;
  }
}

export function logout() {
  auth.clear();
  // Stateless JWT — bara klienten kastar token. Endpoint anropas best-effort.
  api('/api/auth/logout', { method: 'POST' }).catch(() => {});
}

let googleScriptLoading: Promise<void> | null = null;
function loadGoogleScript(): Promise<void> {
  if (googleScriptLoading) return googleScriptLoading;
  googleScriptLoading = new Promise((resolve, reject) => {
    if ((window as any).google?.accounts?.id) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Kunde inte ladda Google Sign-In'));
    document.head.appendChild(s);
  });
  return googleScriptLoading;
}

export async function initGoogleSignIn(clientId: string, onCredential: (idToken: string) => void): Promise<void> {
  if (!clientId) throw new Error('GOOGLE_CLIENT_ID saknas');
  await loadGoogleScript();
  (window as any).google.accounts.id.initialize({
    client_id: clientId,
    callback: (response: any) => onCredential(response.credential),
    auto_select: false,
    cancel_on_tap_outside: true,
  });
}

export function renderGoogleButton(el: HTMLElement) {
  (window as any).google?.accounts?.id?.renderButton(el, {
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'left',
  });
}
