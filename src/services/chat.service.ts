import { APP_CONFIG } from '../config/app.config';
import type { ChatMessage, ConnectionState } from '../types';

export interface ChatSubscriptionHandlers {
  onMessage: (message: ChatMessage) => void;
  onConnectionChange: (state: ConnectionState) => void;
}

/**
 * Chat transport contract for Cloudflare Durable Objects WebSockets.
 * In development mock mode, messages remain strictly local to the current
 * browser tab and are labeled `local-only` so the UI never implies delivery
 * to remote users.
 */
export interface IChatService {
  readonly isRealtimeConnected: boolean;
  connect(meetingId: string, handlers: ChatSubscriptionHandlers): void;
  sendMessage(message: Omit<ChatMessage, 'status'>): Promise<ChatMessage>;
  disconnect(): void;
}

export class DurableObjectChatAdapter implements IChatService {
  private socket: WebSocket | null = null;
  private handlers: ChatSubscriptionHandlers | null = null;
  public isRealtimeConnected = false;

  connect(meetingId: string, handlers: ChatSubscriptionHandlers): void {
    this.handlers = handlers;

    if (APP_CONFIG.isMockMode || !APP_CONFIG.signaling.configured) {
      this.isRealtimeConnected = false;
      handlers.onConnectionChange('disconnected');
      return;
    }

    const wsUrl = APP_CONFIG.signaling.buildRoomSocketUrl(meetingId);
    handlers.onConnectionChange('connecting');

    try {
      this.socket = new WebSocket(wsUrl);
      this.socket.addEventListener('open', () => {
        this.isRealtimeConnected = true;
        this.handlers?.onConnectionChange('connected');
      });
      this.socket.addEventListener('close', () => {
        this.isRealtimeConnected = false;
        this.handlers?.onConnectionChange('disconnected');
      });
      this.socket.addEventListener('error', () => {
        this.isRealtimeConnected = false;
        this.handlers?.onConnectionChange('failed');
      });
      this.socket.addEventListener('message', (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as { type?: string; payload?: ChatMessage };
          if (parsed.type === 'chat-message' && parsed.payload) {
            this.handlers?.onMessage(parsed.payload);
          }
        } catch {
          // Ignore malformed envelopes.
        }
      });
    } catch {
      this.isRealtimeConnected = false;
      handlers.onConnectionChange('failed');
    }
  }

  async sendMessage(message: Omit<ChatMessage, 'status'>): Promise<ChatMessage> {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      const outbound: ChatMessage = { ...message, status: 'sent' };
      this.socket.send(JSON.stringify({ type: 'chat-message', payload: outbound }));
      return outbound;
    }

    // Honest local-only state when Durable Object WebSocket is not configured.
    return { ...message, status: 'local-only' };
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.isRealtimeConnected = false;
    this.handlers = null;
  }
}

export const createChatService = (): IChatService => new DurableObjectChatAdapter();
