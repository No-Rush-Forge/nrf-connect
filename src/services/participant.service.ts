import { APP_CONFIG } from '../config/app.config';
import type { ApiResult, Participant } from '../types';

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

export const participantService: IParticipantService = {
  async muteParticipant(_meetingCode, _participantId) {
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  async removeParticipant(_meetingCode, _participantId) {
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  async admitFromWaitingRoom(_meetingCode, _participantId) {
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  async denyFromWaitingRoom(_meetingCode, _participantId) {
    return { ok: true, isMock: APP_CONFIG.isMockMode };
  },

  canModerate(localParticipant) {
    if (!localParticipant) return false;
    return localParticipant.role === 'host' || localParticipant.role === 'co-host';
  },
};
