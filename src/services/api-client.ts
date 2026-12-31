import { APP_CONFIG } from '../config/app.config';
import type { ApiResult, AuthSession } from '../types';

export function readStoredAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.session);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function writeStoredAuthSession(session: AuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(APP_CONFIG.storageKeys.session);
    } else {
      localStorage.setItem(APP_CONFIG.storageKeys.session, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
}

export function getStoredAccessToken(): string | null {
  return readStoredAuthSession()?.accessToken ?? null;
}

export async function workerFetch<T>(
  endpoint: string,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  const baseUrl = APP_CONFIG.api.baseUrl.replace(/\/$/, '');
  const token = getStoredAccessToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      ...init,
      headers,
    });
    const text = await res.text();
    const parsed = text ? (JSON.parse(text) as T & { error?: string }) : undefined;

    if (!res.ok) {
      return {
        ok: false,
        error: parsed?.error || `Request failed (${res.status})`,
        isMock: false,
      };
    }

    return {
      ok: true,
      data: parsed,
      isMock: false,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
      isMock: false,
    };
  }
}

export async function supabaseAuthFetch<T>(
  path: string,
  init: RequestInit = {},
  accessToken?: string | null,
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const baseUrl = APP_CONFIG.supabase.url.replace(/\/$/, '');
  const headers = new Headers(init.headers);
  headers.set('apikey', APP_CONFIG.supabase.anonKey);
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(`${baseUrl}/auth/v1${path}`, {
      ...init,
      headers,
    });
    const text = await res.text();
    const parsed = text
      ? (JSON.parse(text) as T & { error_description?: string; msg?: string; error?: string })
      : null;

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: parsed?.error_description || parsed?.msg || parsed?.error || `Auth error (${res.status})`,
      };
    }

    return { ok: true, status: res.status, data: parsed };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}
