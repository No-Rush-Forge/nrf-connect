import { APP_CONFIG } from '../config/app.config';
import { MOCK_USER } from '../config/mock-data';
import type { ApiResult, AuthSession, UserProfile } from '../types';
import {
  readStoredAuthSession,
  supabaseAuthFetch,
  workerFetch,
  writeStoredAuthSession,
} from './api-client';

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

/**
 * Contract for Supabase Auth integration.
 * Replace mock implementations with `@supabase/supabase-js` calls
 * (`supabase.auth.signInWithPassword`, `signUp`, `resetPasswordForEmail`, etc.)
 * once `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are provisioned.
 */
export interface IAuthService {
  getSession(): Promise<ApiResult<AuthSession | null>>;
  login(payload: LoginPayload): Promise<ApiResult<AuthSession>>;
  register(payload: RegisterPayload): Promise<ApiResult<{ email: string; requiresVerification: boolean }>>;
  logout(): Promise<ApiResult<void>>;
  requestPasswordReset(email: string): Promise<ApiResult<{ email: string }>>;
  resetPassword(newPassword: string, token?: string): Promise<ApiResult<void>>;
  resendVerificationEmail(email: string): Promise<ApiResult<void>>;
}

const delay = (ms = 320) => new Promise((resolve) => setTimeout(resolve, ms));

function loadStoredProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.profile);
    if (raw) {
      return JSON.parse(raw) as UserProfile;
    }
  } catch {
    // Fallback to seed profile if storage is unreadable.
  }
  return MOCK_USER;
}

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.session);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

function writeStoredSession(session: AuthSession | null): void {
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

interface SupabaseTokenResponse {
  access_token: string;
  expires_in?: number;
  user?: {
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
    user_metadata?: { full_name?: string };
    created_at?: string;
  };
}

function mapSupabaseFallbackUser(
  user: NonNullable<SupabaseTokenResponse['user']>,
): UserProfile {
  return {
    id: user.id,
    fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'NRF Member',
    email: user.email ?? '',
    roleTitle: 'Member',
    organization: 'NoRush Forge',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
    createdAt: user.created_at ?? new Date().toISOString(),
    emailVerified: Boolean(user.email_confirmed_at),
    visibility: 'organization',
  };
}

export const authService: IAuthService = {
  async getSession() {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      const existing = readStoredAuthSession();
      if (!existing?.accessToken) {
        return { ok: true, data: null, isMock: false };
      }

      if (existing.expiresAt && new Date(existing.expiresAt).getTime() <= Date.now()) {
        writeStoredAuthSession(null);
        return { ok: true, data: null, isMock: false };
      }

      const profileRes = await workerFetch<UserProfile>(APP_CONFIG.api.endpoints.currentUser);
      if (profileRes.ok && profileRes.data) {
        const refreshed: AuthSession = {
          ...existing,
          user: profileRes.data,
          isMockSession: false,
        };
        writeStoredAuthSession(refreshed);
        return { ok: true, data: refreshed, isMock: false };
      }

      return { ok: true, data: existing, isMock: false };
    }

    const existing = readStoredSession();
    if (existing) {
      return { ok: true, data: existing, isMock: true };
    }

    // Boot into a clearly labeled development session so the workspace is inspectable immediately.
    const defaultSession: AuthSession = {
      user: loadStoredProfile(),
      accessToken: null,
      expiresAt: null,
      isMockSession: true,
    };
    writeStoredSession(defaultSession);
    return { ok: true, data: defaultSession, isMock: true };
  },

  async login(payload) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      const res = await supabaseAuthFetch<SupabaseTokenResponse>('/token?grant_type=password', {
        method: 'POST',
        body: JSON.stringify({
          email: payload.email.trim(),
          password: payload.password,
        }),
      });

      if (!res.ok || !res.data?.access_token || !res.data.user) {
        return { ok: false, error: res.error || 'Invalid email or password.', isMock: false };
      }

      const expiresAt = res.data.expires_in
        ? new Date(Date.now() + res.data.expires_in * 1000).toISOString()
        : null;

      const initialSession: AuthSession = {
        user: mapSupabaseFallbackUser(res.data.user),
        accessToken: res.data.access_token,
        expiresAt,
        isMockSession: false,
      };
      writeStoredAuthSession(initialSession);

      const profileRes = await workerFetch<UserProfile>(APP_CONFIG.api.endpoints.currentUser);
      const finalSession: AuthSession = {
        ...initialSession,
        user: profileRes.ok && profileRes.data ? profileRes.data : initialSession.user,
      };
      writeStoredAuthSession(finalSession);
      return { ok: true, data: finalSession, isMock: false };
    }

    await delay(420);

    const baseProfile = loadStoredProfile();
    const session: AuthSession = {
      user: {
        ...baseProfile,
        email: payload.email.trim(),
      },
      accessToken: null,
      expiresAt: payload.rememberMe
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null,
      isMockSession: true,
    };
    writeStoredSession(session);
    return { ok: true, data: session, isMock: true };
  },

  async register(payload) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      const res = await supabaseAuthFetch<{ user?: { email_confirmed_at?: string | null } }>(
        '/signup',
        {
          method: 'POST',
          body: JSON.stringify({
            email: payload.email.trim(),
            password: payload.password,
            data: { full_name: payload.fullName.trim() },
          }),
        },
      );

      if (!res.ok) {
        return { ok: false, error: res.error || 'Registration failed.', isMock: false };
      }

      return {
        ok: true,
        data: {
          email: payload.email.trim(),
          requiresVerification: !res.data?.user?.email_confirmed_at,
        },
        isMock: false,
      };
    }

    await delay(480);

    const updatedProfile: UserProfile = {
      ...loadStoredProfile(),
      fullName: payload.fullName.trim(),
      email: payload.email.trim(),
      emailVerified: false,
    };
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.profile, JSON.stringify(updatedProfile));
    } catch {
      // Ignore storage errors.
    }

    return {
      ok: true,
      data: { email: updatedProfile.email, requiresVerification: true },
      isMock: true,
    };
  },

  async logout() {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      const existing = readStoredAuthSession();
      if (existing?.accessToken) {
        await supabaseAuthFetch('/logout', { method: 'POST' }, existing.accessToken);
      }
      writeStoredAuthSession(null);
      return { ok: true, isMock: false };
    }

    await delay(200);
    writeStoredSession(null);
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  async requestPasswordReset(email) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      const res = await supabaseAuthFetch('/recover', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error || 'Unable to send reset email.', isMock: false };
      }
      return { ok: true, data: { email: email.trim() }, isMock: false };
    }

    await delay(420);
    return {
      ok: true,
      data: { email: email.trim() },
      isMock: APP_CONFIG.isMockMode,
    };
  },

  async resetPassword(newPassword, token) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      const accessToken = token || readStoredAuthSession()?.accessToken;
      if (!accessToken) {
        return { ok: false, error: 'Missing password recovery session token.', isMock: false };
      }
      const res = await supabaseAuthFetch(
        '/user',
        { method: 'PUT', body: JSON.stringify({ password: newPassword }) },
        accessToken,
      );
      return res.ok ? { ok: true, isMock: false } : { ok: false, error: res.error, isMock: false };
    }

    await delay(420);
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  async resendVerificationEmail(email) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      const res = await supabaseAuthFetch('/resend', {
        method: 'POST',
        body: JSON.stringify({ type: 'signup', email: email.trim() }),
      });
      return res.ok ? { ok: true, isMock: false } : { ok: false, error: res.error, isMock: false };
    }

    await delay(320);
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },
};
