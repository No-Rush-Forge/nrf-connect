import { APP_CONFIG } from '../config/app.config';
import type { ApiResult, Participant } from '../types';
import { workerFetch } from './api-client';

/**
 * Planned backend moderation contract.
 * In production, host permissions (mute, remove, admit from waiting room,
 * end room) must be verified server-side on Cloudflare Workers / Durable Objects.
 */
export interface IParticipantService {
  muteParticipant(meetingCode: string, participantId: string): Promise<ApiResult<void>>;
  removeParticipant(meetingCode: string, participantId: string): Promise<ApiResult<void>>;
  admitFromWaitingRoom(meetingCode: string, participantId: string): Promise<ApiResult<void>>;
  denyFromWaitingRoom(meetingCode: string, participantId: string): Promise<ApiResult<void>>;
  canModerate(localParticipant?: Participant | null): boolean;
}

async function moderate(
  meetingCode: string,
  participantId: string,
  action: 'mute' | 'remove' | 'admit' | 'deny',
): Promise<ApiResult<void>> {
  if (!APP_CONFIG.isMockMode && APP_CONFIG.api.configured) {
    return workerFetch<void>(APP_CONFIG.api.endpoints.moderateParticipant(meetingCode, participantId), {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  }
  return { ok: true, isMock: APP_CONFIG.isMockMode };
}

export const participantService: IParticipantService = {
  muteParticipant: (meetingCode, participantId) => moderate(meetingCode, participantId, 'mute'),
  removeParticipant: (meetingCode, participantId) => moderate(meetingCode, participantId, 'remove'),
  admitFromWaitingRoom: (meetingCode, participantId) => moderate(meetingCode, participantId, 'admit'),
  denyFromWaitingRoom: (meetingCode, participantId) => moderate(meetingCode, participantId, 'deny'),

  canModerate(localParticipant) {
    if (!localParticipant) return false;
    return localParticipant.role === 'host' || localParticipant.role === 'co-host';
  },
};
