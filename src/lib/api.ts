const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const basePath = BASE;

export function apiUrl(path: string): string {
  return `${BASE}${path}`;
}

const IMG_VERSION = '20260517';

export function exerciseImg(image: string): string {
  return `${BASE}/exercises/${image}?v=${IMG_VERSION}`;
}

export function haptic(ms: number = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(ms);
  }
}

const USER_KEY = 'tamrini_user_id';
const TOKEN_KEY = 'tamrini_token';

export function getCurrentUserId(): number | null {
  if (typeof window === 'undefined') return null;
  // No token → not authenticated, regardless of any stale stored id.
  if (!localStorage.getItem(TOKEN_KEY)) return null;
  const id = localStorage.getItem(USER_KEY);
  return id ? parseInt(id) : null;
}

export function setCurrentUserId(id: number | null) {
  if (typeof window === 'undefined') return;
  if (id == null) localStorage.removeItem(USER_KEY);
  else localStorage.setItem(USER_KEY, String(id));
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token == null) localStorage.removeItem(TOKEN_KEY);
  else localStorage.setItem(TOKEN_KEY, token);
}

// Clears the local session. Used on logout and on a rejected token.
export function clearSession() {
  setToken(null);
  setCurrentUserId(null);
}

const WELCOME_KEY = 'tamrini_welcome';

// Set right after a brand-new account is created, so the home page can
// greet the user once and point them to the schedule editor.
export function markNewUser() {
  if (typeof window !== 'undefined') localStorage.setItem(WELCOME_KEY, '1');
}

export function consumeNewUserFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const v = localStorage.getItem(WELCOME_KEY);
  if (v) localStorage.removeItem(WELCOME_KEY);
  return !!v;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init?.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(apiUrl(path), { ...init, headers });
  // A 401 on an authenticated request means the token is invalid/expired —
  // drop it and bounce back to the login gate.
  if (res.status === 401 && token && typeof window !== 'undefined') {
    clearSession();
    window.location.reload();
  }
  return res;
}
