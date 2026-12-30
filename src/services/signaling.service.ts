import { APP_CONFIG } from '../config/app.config';
import type { ConnectionState, SignalingEnvelope } from '../types';

export type SignalingListener = (envelope: SignalingEnvelope) => void;
export type SignalingStateListener = (state: ConnectionState) => void;

/**
 * Signaling transport abstraction.
 * WebRTCManager depends exclusively on this interface so Cloudflare Durable
 * Objects WebSocket signaling can be plugged in without rewriting meeting UI.
 */
export interface ISignalingService {
  readonly state: ConnectionState;
  connect(meetingId: string, participantId: string): Promise<void>;
  send(envelope: Omit<SignalingEnvelope, 'timestamp'>): void;
  onMessage(listener: SignalingListener): () => void;
  onStateChange(listener: SignalingStateListener): () => void;
  disconnect(): void;
}

export class CloudflareSignalingService implements ISignalingService {
  private socket: WebSocket | null = null;
  private messageListeners = new Set<SignalingListener>();
  private stateListeners = new Set<SignalingStateListener>();
  private _state: ConnectionState = 'idle';

  get state(): ConnectionState {
    return this._state;
  }

  private setState(next: ConnectionState): void {
    this._state = next;
    this.stateListeners.forEach((listener) => listener(next));
  }

  async connect(meetingId: string, participantId: string): Promise<void> {
    if (APP_CONFIG.isMockMode || !APP_CONFIG.signaling.configured) {
      // Do not fabricate a connected remote signaling channel.
      this.setState('disconnected');
      return;
    }

    const url = APP_CONFIG.signaling.buildRoomSocketUrl(meetingId);
    this.setState('connecting');

    await new Promise<void>((resolve) => {
      try {
        this.socket = new WebSocket(url);

        this.socket.addEventListener('open', () => {
          this.setState('connected');
          this.send({
            type: 'join',
            meetingId,
            fromParticipantId: participantId,
          });
          resolve();
        });

        this.socket.addEventListener('message', (event) => {
          try {
            const envelope = JSON.parse(String(event.data)) as SignalingEnvelope;
            this.messageListeners.forEach((listener) => listener(envelope));
          } catch {
            // Ignore malformed signaling messages.
          }
        });

        this.socket.addEventListener('close', () => {
          this.setState('disconnected');
        });

        this.socket.addEventListener('error', () => {
          this.setState('failed');
          resolve();
        });
      } catch {
        this.setState('failed');
        resolve();
      }
    });
  }

  send(envelope: Omit<SignalingEnvelope, 'timestamp'>): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }
    const payload: SignalingEnvelope = {
      ...envelope,
      timestamp: new Date().toISOString(),
    };
    this.socket.send(JSON.stringify(payload));
  }

  onMessage(listener: SignalingListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  onStateChange(listener: SignalingStateListener): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.setState('disconnected');
  }
}

export const createSignalingService = (): ISignalingService => new CloudflareSignalingService();
