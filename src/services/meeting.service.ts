import { APP_CONFIG } from '../config/app.config';
import {
  ASSET_PATHS,
  MOCK_ACTIVITY,
  MOCK_DASHBOARD_STATS,
  MOCK_MEETINGS,
} from '../config/mock-data';
import type {
  ActivityItem,
  ApiResult,
  CreateMeetingInput,
  DashboardStats,
  MeetingRecord,
  MeetingStatus,
  UserProfile,
} from '../types';
import { generateMeetingCode } from '../utils/meeting.utils';
import { workerFetch } from './api-client';

/**
 * Planned Cloudflare Workers REST API endpoints:
 * - GET    APP_CONFIG.api.endpoints.meetings
 * - POST   APP_CONFIG.api.endpoints.meetings
 * - GET    APP_CONFIG.api.endpoints.meetingById(code)
 * - POST   APP_CONFIG.api.endpoints.endMeeting(code)
 * - GET    APP_CONFIG.api.endpoints.meetingHistory
 *
 * All meeting ownership and access checks must be enforced server-side.
 */
export interface IMeetingService {
  listMeetings(): Promise<ApiResult<MeetingRecord[]>>;
  getMeetingByCode(code: string): Promise<ApiResult<MeetingRecord | null>>;
  createMeeting(input: CreateMeetingInput, host: UserProfile): Promise<ApiResult<MeetingRecord>>;
  updateMeetingStatus(code: string, status: MeetingStatus, durationSeconds?: number): Promise<ApiResult<MeetingRecord>>;
  deleteMeeting(code: string): Promise<ApiResult<void>>;
  getDashboardStats(meetings: MeetingRecord[]): DashboardStats;
  getRecentActivity(): ActivityItem[];
}

const delay = (ms = 240) => new Promise((resolve) => setTimeout(resolve, ms));

function readMeetings(): MeetingRecord[] {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.meetings);
    if (raw) {
      const parsed = JSON.parse(raw) as MeetingRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to deterministic seed records.
  }
  return MOCK_MEETINGS;
}

function writeMeetings(meetings: MeetingRecord[]): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.meetings, JSON.stringify(meetings));
  } catch {
    // Ignore storage write errors.
  }
}

export const meetingService: IMeetingService = {
  async listMeetings() {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.api.configured) {
      return workerFetch<MeetingRecord[]>(APP_CONFIG.api.endpoints.meetings);
    }

    await delay(140);
    const items = readMeetings();
    return { ok: true, data: items, isMock: APP_CONFIG.isMockMode };
  },

  async getMeetingByCode(code) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.api.configured) {
      const res = await workerFetch<MeetingRecord>(APP_CONFIG.api.endpoints.meetingById(code));
      if (!res.ok) {
        return { ok: true, data: null, isMock: false };
      }
      return res;
    }

    await delay(120);
    const normalized = code.trim().toLowerCase();
    const match = readMeetings().find((m) => m.code.toLowerCase() === normalized) ?? null;
    return { ok: true, data: match, isMock: APP_CONFIG.isMockMode };
  },

  async createMeeting(input, host) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.api.configured) {
      return workerFetch<MeetingRecord>(APP_CONFIG.api.endpoints.meetings, {
        method: 'POST',
        body: JSON.stringify(input),
      });
    }

    await delay(340);

    const code = generateMeetingCode();
    const nowIso = new Date().toISOString();
    let scheduledFor: string | undefined;

    if (input.type === 'scheduled' && input.scheduledDate && input.scheduledTime) {
      const combined = new Date(`${input.scheduledDate}T${input.scheduledTime}:00`);
      scheduledFor = Number.isNaN(combined.getTime()) ? nowIso : combined.toISOString();
    }

    const record: MeetingRecord = {
      id: `mtg-${Date.now()}`,
      code,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      type: input.type,
      status: input.type === 'instant' ? 'live' : 'upcoming',
      hostId: host.id,
      hostName: host.fullName,
      scheduledFor,
      startedAt: input.type === 'instant' ? nowIso : undefined,
      durationSeconds: 0,
      participantsCount: 1,
      participantNames: [host.fullName],
      participantAvatars: [host.avatarUrl ?? ASSET_PATHS.avatarArjun],
      settings: { ...input.settings },
      createdAt: nowIso,
    };

    const existing = readMeetings();
    writeMeetings([record, ...existing]);
    return { ok: true, data: record, isMock: true };
  },

  async updateMeetingStatus(code, status, durationSeconds) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.api.configured) {
      if (status === 'completed') {
        return workerFetch<MeetingRecord>(APP_CONFIG.api.endpoints.endMeeting(code), {
          method: 'POST',
          body: JSON.stringify({ durationSeconds }),
        });
      }
      return workerFetch<MeetingRecord>(APP_CONFIG.api.endpoints.meetingById(code), {
        method: 'PATCH',
        body: JSON.stringify({ status, durationSeconds }),
      });
    }

    await delay(180);
    const normalized = code.trim().toLowerCase();
    const items = readMeetings();
    const idx = items.findIndex((m) => m.code.toLowerCase() === normalized);
    if (idx === -1) {
      return { ok: false, error: 'Meeting record not found.', isMock: true };
    }
    const existing = items[idx];
    const updated: MeetingRecord = {
      ...existing,
      status,
      endedAt: status === 'completed' ? new Date().toISOString() : existing.endedAt,
      durationSeconds:
        typeof durationSeconds === 'number'
          ? Math.max(existing.durationSeconds, durationSeconds)
          : existing.durationSeconds,
    };
    const next = [...items];
    next[idx] = updated;
    writeMeetings(next);
    return { ok: true, data: updated, isMock: true };
  },

  async deleteMeeting(code) {
    if (!APP_CONFIG.isMockMode && APP_CONFIG.api.configured) {
      return workerFetch<void>(APP_CONFIG.api.endpoints.meetingById(code), {
        method: 'DELETE',
      });
    }

    await delay(180);
    const normalized = code.trim().toLowerCase();
    const next = readMeetings().filter((m) => m.code.toLowerCase() !== normalized);
    writeMeetings(next);
    return { ok: true, isMock: true };
  },

  getDashboardStats(meetings) {
    const upcomingCount = meetings.filter((m) => m.status === 'upcoming').length;
    const completed = meetings.filter((m) => m.status === 'completed');
    const totalMinutes = Math.round(
      completed.reduce((sum, item) => sum + item.durationSeconds, 0) / 60,
    );
    const avgParticipants =
      meetings.length > 0
        ? Number(
            (
              meetings.reduce((sum, item) => sum + item.participantsCount, 0) / meetings.length
            ).toFixed(1),
          )
        : 0;

    return {
      meetingsThisWeek: Math.max(MOCK_DASHBOARD_STATS.meetingsThisWeek, meetings.length),
      totalMinutesThisMonth: Math.max(240, totalMinutes + 960),
      upcomingScheduled: upcomingCount,
      averageParticipants: avgParticipants || MOCK_DASHBOARD_STATS.averageParticipants,
    };
  },

  getRecentActivity() {
    return MOCK_ACTIVITY;
  },
};
