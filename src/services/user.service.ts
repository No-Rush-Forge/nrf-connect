import { APP_CONFIG } from '../config/app.config';
import { DEFAULT_PREFERENCES, MOCK_USER } from '../config/mock-data';
import type { ApiResult, UserPreferences, UserProfile } from '../types';

export interface UpdateProfilePayload {
  fullName: string;
  roleTitle: string;
  organization: string;
  timezone: string;
  avatarUrl?: string;
  visibility?: UserProfile['visibility'];
}

/**
 * Planned Cloudflare Workers integration:
 * GET  APP_CONFIG.api.endpoints.currentUser
 * PATCH APP_CONFIG.api.endpoints.updateProfile
 */
export interface IUserService {
  getProfile(): Promise<ApiResult<UserProfile>>;
  updateProfile(payload: UpdateProfilePayload): Promise<ApiResult<UserProfile>>;
  getPreferences(): UserPreferences;
  savePreferences(preferences: UserPreferences): UserPreferences;
  changePassword(currentPassword: string, newPassword: string): Promise<ApiResult<void>>;
}

const delay = (ms = 280) => new Promise((resolve) => setTimeout(resolve, ms));

export const userService: IUserService = {
  async getProfile() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.storageKeys.profile);
      if (raw) {
        return { ok: true, data: JSON.parse(raw) as UserProfile, isMock: true };
      }
    } catch {
      // Return seed user when storage fails.
    }
    return { ok: true, data: MOCK_USER, isMock: APP_CONFIG.isMockMode };
  },

  async updateProfile(payload) {
    await delay(360);
    if (!APP_CONFIG.isMockMode && APP_CONFIG.api.configured) {
      return {
        ok: false,
        error: 'Cloudflare Workers profile endpoint is not yet connected.',
        isMock: false,
      };
    }

    const current = (await this.getProfile()).data ?? MOCK_USER;
    const updated: UserProfile = {
      ...current,
      fullName: payload.fullName.trim(),
      roleTitle: payload.roleTitle.trim(),
      organization: payload.organization.trim(),
      timezone: payload.timezone.trim(),
      avatarUrl: payload.avatarUrl ?? current.avatarUrl,
      visibility: payload.visibility ?? current.visibility,
    };

    try {
      localStorage.setItem(APP_CONFIG.storageKeys.profile, JSON.stringify(updated));
      const sessionRaw = localStorage.getItem(APP_CONFIG.storageKeys.session);
      if (sessionRaw) {
        const session = JSON.parse(sessionRaw) as { user: UserProfile };
        session.user = updated;
        localStorage.setItem(APP_CONFIG.storageKeys.session, JSON.stringify(session));
      }
    } catch {
      // Ignore storage write errors.
    }

    return { ok: true, data: updated, isMock: true };
  },

  getPreferences() {
    try {
      const raw = localStorage.getItem(APP_CONFIG.storageKeys.preferences);
      if (raw) {
        return { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<UserPreferences>) };
      }
    } catch {
      // Return defaults on error.
    }
    return DEFAULT_PREFERENCES;
  },

  savePreferences(preferences) {
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.preferences, JSON.stringify(preferences));
    } catch {
      // Ignore storage errors.
    }
    return preferences;
  },

  async changePassword(_currentPassword, _newPassword) {
    await delay(360);
    return { ok: true, isMock: true };
  },
};
