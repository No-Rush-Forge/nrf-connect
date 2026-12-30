export type ThemeMode = 'light' | 'dark' | 'system';

export type ConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'failed';

export type MeetingType = 'instant' | 'scheduled';

export type MeetingStatus = 'upcoming' | 'live' | 'completed' | 'cancelled';

export type MeetingAccessLevel = 'public' | 'organization' | 'invite-only';

export type UserRole = 'host' | 'co-host' | 'participant';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  roleTitle: string;
  organization: string;
  avatarUrl?: string;
  timezone: string;
  createdAt: string;
  emailVerified: boolean;
  visibility: 'organization' | 'contacts' | 'private';
}

export interface AuthSession {
  user: UserProfile;
  accessToken: string | null;
  expiresAt: string | null;
  isMockSession: boolean;
}

export interface MeetingSettings {
  waitingRoomEnabled: boolean;
  defaultMicMuted: boolean;
  defaultCameraOff: boolean;
  allowScreenShare: boolean;
  allowChat: boolean;
  accessLevel: MeetingAccessLevel;
}

export interface MeetingRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  type: MeetingType;
  status: MeetingStatus;
  hostId: string;
  hostName: string;
  scheduledFor?: string;
  startedAt?: string;
  endedAt?: string;
  durationSeconds: number;
  participantsCount: number;
  participantNames: string[];
  participantAvatars: string[];
  settings: MeetingSettings;
  createdAt: string;
  notes?: string;
}

export interface CreateMeetingInput {
  title: string;
  description?: string;
  type: MeetingType;
  scheduledDate?: string;
  scheduledTime?: string;
  settings: MeetingSettings;
}

export interface Participant {
  id: string;
  userId: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
  isLocal: boolean;
  isMicOn: boolean;
  isCameraOn: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  isSpeaking: boolean;
  connectionState: ConnectionState;
  joinedAt: string;
  inWaitingRoom?: boolean;
  stream?: MediaStream | null;
}

export interface ChatMessage {
  id: string;
  meetingId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string;
  content: string;
  createdAt: string;
  status: 'sending' | 'sent' | 'failed' | 'local-only';
  isLocal: boolean;
}

export interface ActivityItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  meetingCode?: string;
  category: 'meeting' | 'participant' | 'settings' | 'security';
}

export interface DashboardStats {
  meetingsThisWeek: number;
  totalMinutesThisMonth: number;
  upcomingScheduled: number;
  averageParticipants: number;
}

export interface NotificationToast {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'danger';
  durationMs?: number;
}

export interface MediaDeviceOption {
  deviceId: string;
  label: string;
  kind: MediaDeviceKind;
}

export interface UserPreferences {
  theme: ThemeMode;
  language: string;
  meetingReminders: boolean;
  desktopNotifications: boolean;
  chatSoundAlerts: boolean;
  defaultAudioInputId: string;
  defaultVideoInputId: string;
  defaultAudioOutputId: string;
  defaultMicMuted: boolean;
  defaultCameraOff: boolean;
  profileVisibility: 'organization' | 'contacts' | 'private';
  requireWaitingRoomByDefault: boolean;
  allowExternalLinks: boolean;
}

export interface SignalingEnvelope {
  type:
    | 'join'
    | 'leave'
    | 'offer'
    | 'answer'
    | 'ice-candidate'
    | 'chat-message'
    | 'participant-update'
    | 'host-mute'
    | 'host-remove'
    | 'meeting-ended'
    | 'waiting-room-update'
    | 'ping'
    | 'pong';
  meetingId: string;
  fromParticipantId: string;
  toParticipantId?: string;
  payload?: Record<string, unknown>;
  timestamp: string;
}

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  isMock: boolean;
}

export interface MeetingHistoryQuery {
  search: string;
  status: MeetingStatus | 'all';
  sortBy: 'date-desc' | 'date-asc' | 'duration-desc' | 'title-asc';
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
