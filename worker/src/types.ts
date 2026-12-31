export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ALLOWED_ORIGINS?: string;
  MEETING_ROOM: DurableObjectNamespace;
}

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName?: string;
}

export interface MeetingSettings {
  waitingRoomEnabled: boolean;
  defaultMicMuted: boolean;
  defaultCameraOff: boolean;
  allowScreenShare: boolean;
  allowChat: boolean;
  accessLevel: 'public' | 'organization' | 'invite-only';
}

export interface DbProfile {
  id: string;
  full_name: string;
  email: string;
  role_title: string;
  organization: string;
  avatar_url: string | null;
  timezone: string;
  visibility: 'organization' | 'contacts' | 'private';
  created_at: string;
  updated_at: string;
}

export interface DbMeeting {
  id: string;
  code: string;
  title: string;
  description: string;
  type: 'instant' | 'scheduled';
  status: 'upcoming' | 'live' | 'completed' | 'cancelled';
  host_id: string;
  scheduled_for: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number;
  settings: MeetingSettings;
  notes: string | null;
  created_at: string;
}

export interface DbParticipant {
  id: string;
  meeting_id: string;
  user_id: string | null;
  display_name: string;
  role: 'host' | 'co-host' | 'participant';
  joined_at: string;
  left_at: string | null;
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
