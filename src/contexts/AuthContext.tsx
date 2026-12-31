import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { APP_CONFIG } from '../config/app.config';
import { DEFAULT_PREFERENCES } from '../config/mock-data';
import { authService, userService } from '../services';
import type { LoginPayload, RegisterPayload } from '../services/auth.service';
import type { UpdateProfilePayload } from '../services/user.service';
import type { AuthSession, UserPreferences, UserProfile } from '../types';

interface AuthContextValue {
  session: AuthSession | null;
  user: UserProfile | null;
  preferences: UserPreferences;
  isLoading: boolean;
  isAuthenticated: boolean;
  isMockMode: boolean;
  login: (payload: LoginPayload) => Promise<{ ok: boolean; error?: string }>;
  register: (
    payload: RegisterPayload,
  ) => Promise<{ ok: boolean; error?: string; email?: string }>;
  logout: () => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<{ ok: boolean; error?: string }>;
  updatePreferences: (next: Partial<UserPreferences>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      return userService.getPreferences();
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const result = await authService.getSession();
      if (!active) return;
      if (result.ok && result.data) {
        setSession(result.data);
      } else {
        setSession(null);
      }
      setIsLoading(false);
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await authService.login(payload);
    if (result.ok && result.data) {
      setSession(result.data);
      return { ok: true };
    }
    return { ok: false, error: result.error ?? 'Unable to sign in.' };
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const result = await authService.register(payload);
    if (result.ok && result.data) {
      return { ok: true, email: result.data.email };
    }
    return { ok: false, error: result.error ?? 'Unable to create account.' };
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setSession(null);
  }, []);

  const updateProfile = useCallback(async (payload: UpdateProfilePayload) => {
    const result = await userService.updateProfile(payload);
    if (result.ok && result.data) {
      setSession((prev) => (prev ? { ...prev, user: result.data as UserProfile } : prev));
      return { ok: true };
    }
    return { ok: false, error: result.error ?? 'Unable to save profile changes.' };
  }, []);

  const updatePreferences = useCallback((next: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const merged = { ...prev, ...next };
      userService.savePreferences(merged);
      return merged;
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      preferences,
      isLoading,
      isAuthenticated: Boolean(session),
      isMockMode: session ? session.isMockSession : APP_CONFIG.isMockMode,
      login,
      register,
      logout,
      updateProfile,
      updatePreferences,
    }),
    [session, preferences, isLoading, login, register, logout, updateProfile, updatePreferences],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
