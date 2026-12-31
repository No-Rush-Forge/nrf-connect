import { DurableObject } from 'cloudflare:workers';
import type { Env, SignalingEnvelope } from './types';

interface SocketAttachment {
  participantId: string;
  userId?: string;
  meetingId: string;
}

export class MeetingRoom extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/internal/broadcast') {
      const envelope = (await request.json()) as SignalingEnvelope;
      this.broadcast(envelope);
      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const participantId = url.searchParams.get('participantId') ?? '';
    const userId = url.searchParams.get('userId') ?? undefined;
    const meetingId = url.searchParams.get('meetingId') ?? '';

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      participantId,
      userId,
      meetingId,
    } satisfies SocketAttachment);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;

    let envelope: SignalingEnvelope;
    try {
      envelope = JSON.parse(message) as SignalingEnvelope;
    } catch {
      return;
    }

    if (!envelope || !envelope.type) return;

    if (envelope.type === 'ping') {
      ws.send(
        JSON.stringify({
          type: 'pong',
          meetingId: envelope.meetingId,
          fromParticipantId: 'server',
          timestamp: new Date().toISOString(),
        } satisfies SignalingEnvelope),
      );
      return;
    }

    if (envelope.type === 'join' && envelope.fromParticipantId) {
      const current = (ws.deserializeAttachment() as SocketAttachment | null) ?? {
        participantId: envelope.fromParticipantId,
        meetingId: envelope.meetingId,
      };
      ws.serializeAttachment({
        ...current,
        participantId: envelope.fromParticipantId,
        meetingId: envelope.meetingId || current.meetingId,
      } satisfies SocketAttachment);
    }

    const stamped: SignalingEnvelope = {
      ...envelope,
      timestamp: envelope.timestamp || new Date().toISOString(),
    };

    if (stamped.toParticipantId) {
      this.sendToParticipant(stamped.toParticipantId, stamped, ws);
      return;
    }

    this.broadcast(stamped, ws);
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = ws.deserializeAttachment() as SocketAttachment | null;
    if (meta?.participantId) {
      this.broadcast(
        {
          type: 'leave',
          meetingId: meta.meetingId,
          fromParticipantId: meta.participantId,
          timestamp: new Date().toISOString(),
        },
        ws,
      );
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // Ignore already-closed sockets.
    }
  }

  private sendToParticipant(
    targetParticipantId: string,
    envelope: SignalingEnvelope,
    sender?: WebSocket,
  ): void {
    const payload = JSON.stringify(envelope);
    for (const sock of this.ctx.getWebSockets()) {
      if (sock === sender) continue;
      const meta = sock.deserializeAttachment() as SocketAttachment | null;
      if (meta?.participantId === targetParticipantId) {
        try {
          sock.send(payload);
        } catch {
          // Ignore broken socket.
        }
      }
    }
  }

  private broadcast(envelope: SignalingEnvelope, exclude?: WebSocket): void {
    const payload = JSON.stringify(envelope);
    for (const sock of this.ctx.getWebSockets()) {
      if (exclude && sock === exclude) continue;
      try {
        sock.send(payload);
      } catch {
        // Ignore broken socket.
      }
    }
  }
}
