import { APP_CONFIG } from '../config/app.config';
import { MOCK_USER } from '../config/mock-data';
import type { ApiResult, AuthSession, UserProfile } from '../types';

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

export const authService: IAuthService = {
  async getSession() {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      return {
        ok: false,
        error: 'Supabase Auth client is not yet attached. Enable mock mode or configure Auth adapter.',
        isMock: false,
      };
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
    await delay(420);
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      return {
        ok: false,
        error: 'Live Supabase Auth endpoint is pending backend setup.',
        isMock: false,
      };
    }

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
    await delay(480);
    if (!APP_CONFIG.isMockMode && APP_CONFIG.supabase.configured) {
      return {
        ok: false,
        error: 'Live Supabase registration is pending backend setup.',
        isMock: false,
      };
    }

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
    await delay(200);
    writeStoredSession(null);
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  async requestPasswordReset(email) {
    await delay(420);
    return {
      ok: true,
      data: { email: email.trim() },
      isMock: APP_CONFIG.isMockMode,
    };
  },

  async resetPassword(_newPassword, _token) {
    await delay(420);
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  async resendVerificationEmail(_email) {
    await delay(320);
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },
};
