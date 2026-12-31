/**
 * Central frontend configuration for NRF Connect (NoRush Forge).
 *
 * Security invariant: Only public configuration values may live in VITE_* env
 * variables. Never place Supabase service-role keys, API secrets, or TURN
 * credentials in client-side code.
 */

const normalizeEnv = (value: string | undefined, fallback = ''): string =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;

const hasImportMetaEnv = typeof import.meta !== 'undefined' && Boolean(import.meta.env);

const supabaseUrl = normalizeEnv(hasImportMetaEnv ? import.meta.env.VITE_SUPABASE_URL : undefined);
const supabaseAnonKey = normalizeEnv(hasImportMetaEnv ? import.meta.env.VITE_SUPABASE_ANON_KEY : undefined);
const apiBaseUrl = normalizeEnv(hasImportMetaEnv ? import.meta.env.VITE_API_BASE_URL : undefined);
const wsSignalingUrl = normalizeEnv(hasImportMetaEnv ? import.meta.env.VITE_WS_SIGNALING_URL : undefined);
const explicitMockFlag = normalizeEnv(hasImportMetaEnv ? import.meta.env.VITE_USE_MOCK_SERVICES : undefined, 'true');
const stunServerUrls = normalizeEnv(
  hasImportMetaEnv ? import.meta.env.VITE_STUN_SERVER_URLS : undefined,
  'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302',
);
const turnServerUrl = normalizeEnv(hasImportMetaEnv ? import.meta.env.VITE_TURN_SERVER_URL : undefined);

const iceServers: RTCIceServer[] = [
  ...stunServerUrls
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean)
    .map((url) => ({ urls: url })),
  ...(turnServerUrl ? [{ urls: turnServerUrl }] : []),
];

export const APP_CONFIG = {
  productName: 'NRF Connect',
  organizationName: 'NoRush Forge',
  maxPeerParticipants: 4,
  isMockMode: explicitMockFlag !== 'false' || !supabaseUrl || !apiBaseUrl,
  supabase: {
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    configured: Boolean(supabaseUrl && supabaseAnonKey),
  },
  api: {
    baseUrl: apiBaseUrl,
    configured: Boolean(apiBaseUrl),
    /**
     * Planned Cloudflare Workers REST endpoints (to be implemented server-side).
     * Backend authorization must always be enforced on the Worker before
     * reading or mutating Supabase PostgreSQL records.
     */
    endpoints: {
      currentUser: '/api/v1/users/me',
      updateProfile: '/api/v1/users/me',
      meetings: '/api/v1/meetings',
      meetingById: (code: string) => `/api/v1/meetings/${encodeURIComponent(code)}`,
      endMeeting: (code: string) => `/api/v1/meetings/${encodeURIComponent(code)}/end`,
      meetingHistory: '/api/v1/meetings/history',
      participants: (code: string) => `/api/v1/meetings/${encodeURIComponent(code)}/participants`,
      moderateParticipant: (code: string, participantId: string) =>
        `/api/v1/meetings/${encodeURIComponent(code)}/participants/${encodeURIComponent(participantId)}`,
      notifications: '/api/v1/notifications',
    },
  },
  signaling: {
    wsUrl: wsSignalingUrl,
    configured: Boolean(wsSignalingUrl),
    /**
     * Planned Cloudflare Durable Objects WebSocket route:
     * wss://<worker-host>/api/v1/rooms/:meetingCode/ws?token=<supabase-jwt>
     */
    buildRoomSocketUrl: (meetingCode: string) => {
      if (!wsSignalingUrl) return '';
      const base = `${wsSignalingUrl.replace(/\/$/, '')}/api/v1/rooms/${encodeURIComponent(meetingCode)}/ws`;
      try {
        const raw = localStorage.getItem('nrf_connect_mock_session_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as { accessToken?: string | null };
          if (parsed?.accessToken) {
            return `${base}?token=${encodeURIComponent(parsed.accessToken)}`;
          }
        }
      } catch {
        // Ignore storage read errors.
      }
      return base;
    },
  },
  webrtc: {
    iceServers,
  },
  storageKeys: {
    theme: 'nrf_connect_theme',
    preferences: 'nrf_connect_preferences_v1',
    session: 'nrf_connect_mock_session_v1',
    meetings: 'nrf_connect_mock_meetings_v1',
    profile: 'nrf_connect_mock_profile_v1',
  },
} as const;
