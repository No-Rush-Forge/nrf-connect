import { authenticateRequest } from './auth';
import { ensureProfile, mapMeeting, mapProfile, supabaseRest } from './supabase';
import type { DbMeeting, DbParticipant, DbProfile, Env, SignalingEnvelope } from './types';

export { MeetingRoom } from './room';

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '*';
  const allowed = env.ALLOWED_ORIGINS?.split(',').map((s) => s.trim()).filter(Boolean);
  const allowOrigin = !allowed || allowed.length === 0 || allowed.includes(origin) ? origin : allowed[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(data: unknown, status: number, request: Request, env: Env): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(request, env),
    },
  });
}

function generateCode(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const part = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `nrf-${part(4)}-${part(4)}`;
}

async function fetchMeetingWithDetails(env: Env, code: string) {
  const res = await supabaseRest<DbMeeting[]>(
    env,
    `meetings?code=eq.${encodeURIComponent(code.toLowerCase())}&select=*`,
  );
  if (!res.ok || !res.data || res.data.length === 0) return null;
  const meeting = res.data[0];

  const [hostRes, partRes] = await Promise.all([
    supabaseRest<DbProfile[]>(env, `profiles?id=eq.${encodeURIComponent(meeting.host_id)}&select=*`),
    supabaseRest<DbParticipant[]>(env, `meeting_participants?meeting_id=eq.${encodeURIComponent(meeting.id)}&select=*`),
  ]);

  return {
    raw: meeting,
    mapped: mapMeeting(meeting, hostRes.data?.[0] ?? null, partRes.data ?? []),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/api/v1/health' && request.method === 'GET') {
      return jsonResponse({ ok: true, service: 'nrf-connect-api' }, 200, request, env);
    }

    // WebSocket Signaling & Chat Room (Cloudflare Durable Object)
    const wsMatch = path.match(/^\/api\/v1\/rooms\/([^/]+)\/ws$/);
    if (wsMatch) {
      const meetingCode = decodeURIComponent(wsMatch[1]).toLowerCase();
      const user = await authenticateRequest(request, env);
      const roomId = env.MEETING_ROOM.idFromName(meetingCode);
      const stub = env.MEETING_ROOM.get(roomId);
      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set('meetingId', meetingCode);
      if (user) {
        forwardUrl.searchParams.set('userId', user.id);
      }
      return stub.fetch(new Request(forwardUrl.toString(), request));
    }

    // All REST routes below require a valid Supabase JWT
    const authUser = await authenticateRequest(request, env);
    if (!authUser) {
      return jsonResponse({ error: 'Unauthorized' }, 401, request, env);
    }

    // GET /api/v1/users/me
    if (path === '/api/v1/users/me' && request.method === 'GET') {
      const profile = await ensureProfile(env, authUser);
      if (!profile) {
        return jsonResponse({ error: 'Unable to load user profile' }, 500, request, env);
      }
      return jsonResponse(mapProfile(profile, authUser.emailVerified), 200, request, env);
    }

    // PATCH /api/v1/users/me
    if (path === '/api/v1/users/me' && request.method === 'PATCH') {
      const body = (await request.json()) as {
        fullName?: string;
        roleTitle?: string;
        organization?: string;
        timezone?: string;
        avatarUrl?: string;
        visibility?: 'organization' | 'contacts' | 'private';
      };

      await ensureProfile(env, authUser);
      const updated = await supabaseRest<DbProfile[]>(
        env,
        `profiles?id=eq.${encodeURIComponent(authUser.id)}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            ...(body.fullName !== undefined ? { full_name: body.fullName.trim() } : {}),
            ...(body.roleTitle !== undefined ? { role_title: body.roleTitle.trim() } : {}),
            ...(body.organization !== undefined ? { organization: body.organization.trim() } : {}),
            ...(body.timezone !== undefined ? { timezone: body.timezone.trim() } : {}),
            ...(body.avatarUrl !== undefined ? { avatar_url: body.avatarUrl } : {}),
            ...(body.visibility !== undefined ? { visibility: body.visibility } : {}),
            updated_at: new Date().toISOString(),
          }),
        },
      );

      if (!updated.ok || !updated.data?.[0]) {
        return jsonResponse({ error: updated.error || 'Failed to update profile' }, 500, request, env);
      }
      return jsonResponse(mapProfile(updated.data[0], authUser.emailVerified), 200, request, env);
    }

    // GET /api/v1/meetings or /api/v1/meetings/history
    if ((path === '/api/v1/meetings' || path === '/api/v1/meetings/history') && request.method === 'GET') {
      const filter =
        path === '/api/v1/meetings/history'
          ? `status=in.(completed,cancelled)&host_id=eq.${encodeURIComponent(authUser.id)}`
          : `host_id=eq.${encodeURIComponent(authUser.id)}`;

      const meetingsRes = await supabaseRest<DbMeeting[]>(
        env,
        `meetings?${filter}&order=created_at.desc&select=*`,
      );
      if (!meetingsRes.ok) {
        return jsonResponse({ error: meetingsRes.error || 'Failed to list meetings' }, 500, request, env);
      }

      const rows = meetingsRes.data ?? [];
      const hostProfile = await ensureProfile(env, authUser);
      const mapped = rows.map((row) => mapMeeting(row, hostProfile, []));
      return jsonResponse(mapped, 200, request, env);
    }

    // POST /api/v1/meetings
    if (path === '/api/v1/meetings' && request.method === 'POST') {
      const body = (await request.json()) as {
        title?: string;
        description?: string;
        type?: 'instant' | 'scheduled';
        scheduledDate?: string;
        scheduledTime?: string;
        settings?: Record<string, unknown>;
      };

      const profile = await ensureProfile(env, authUser);
      const code = generateCode();
      const nowIso = new Date().toISOString();
      let scheduledFor: string | null = null;
      if (body.type === 'scheduled' && body.scheduledDate && body.scheduledTime) {
        const parsed = new Date(`${body.scheduledDate}T${body.scheduledTime}:00`);
        scheduledFor = Number.isNaN(parsed.getTime()) ? nowIso : parsed.toISOString();
      }

      const meetingType = body.type === 'scheduled' ? 'scheduled' : 'instant';
      const created = await supabaseRest<DbMeeting[]>(env, 'meetings', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          code,
          title: (body.title || 'NRF Connect Meeting').trim(),
          description: (body.description || '').trim(),
          type: meetingType,
          status: meetingType === 'instant' ? 'live' : 'upcoming',
          host_id: authUser.id,
          scheduled_for: scheduledFor,
          started_at: meetingType === 'instant' ? nowIso : null,
          settings: body.settings ?? {
            waitingRoomEnabled: false,
            defaultMicMuted: false,
            defaultCameraOff: false,
            allowScreenShare: true,
            allowChat: true,
            accessLevel: 'organization',
          },
        }),
      });

      if (!created.ok || !created.data?.[0]) {
        return jsonResponse({ error: created.error || 'Failed to create meeting' }, 500, request, env);
      }

      const meeting = created.data[0];
      await supabaseRest(env, 'meeting_participants', {
        method: 'POST',
        body: JSON.stringify({
          meeting_id: meeting.id,
          user_id: authUser.id,
          display_name: profile?.full_name || authUser.email,
          role: 'host',
        }),
      });

      return jsonResponse(mapMeeting(meeting, profile, []), 201, request, env);
    }

    // POST /api/v1/meetings/:code/end
    const endMatch = path.match(/^\/api\/v1\/meetings\/([^/]+)\/end$/);
    if (endMatch && request.method === 'POST') {
      const code = decodeURIComponent(endMatch[1]).toLowerCase();
      const found = await fetchMeetingWithDetails(env, code);
      if (!found) return jsonResponse({ error: 'Meeting not found' }, 404, request, env);
      if (found.raw.host_id !== authUser.id) {
        return jsonResponse({ error: 'Only the host can end this meeting' }, 403, request, env);
      }

      const body = (await request.json().catch(() => ({}))) as { durationSeconds?: number };
      const updated = await supabaseRest<DbMeeting[]>(
        env,
        `meetings?id=eq.${encodeURIComponent(found.raw.id)}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            status: 'completed',
            ended_at: new Date().toISOString(),
            duration_seconds: Math.max(found.raw.duration_seconds, body.durationSeconds ?? 0),
          }),
        },
      );

      const roomStub = env.MEETING_ROOM.get(env.MEETING_ROOM.idFromName(code));
      await roomStub.fetch('https://internal/internal/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'meeting-ended',
          meetingId: code,
          fromParticipantId: authUser.id,
          timestamp: new Date().toISOString(),
        } satisfies SignalingEnvelope),
      });

      return jsonResponse(
        mapMeeting(updated.data?.[0] ?? found.raw, null, []),
        200,
        request,
        env,
      );
    }

    // GET / PATCH / DELETE /api/v1/meetings/:code
    const meetingMatch = path.match(/^\/api\/v1\/meetings\/([^/]+)$/);
    if (meetingMatch) {
      const code = decodeURIComponent(meetingMatch[1]).toLowerCase();
      const found = await fetchMeetingWithDetails(env, code);
      if (!found) return jsonResponse({ error: 'Meeting not found' }, 404, request, env);

      if (request.method === 'GET') {
        return jsonResponse(found.mapped, 200, request, env);
      }

      if (found.raw.host_id !== authUser.id) {
        return jsonResponse({ error: 'Forbidden' }, 403, request, env);
      }

      if (request.method === 'PATCH') {
        const body = (await request.json()) as { status?: string; durationSeconds?: number };
        const updated = await supabaseRest<DbMeeting[]>(
          env,
          `meetings?id=eq.${encodeURIComponent(found.raw.id)}`,
          {
            method: 'PATCH',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({
              ...(body.status ? { status: body.status } : {}),
              ...(body.status === 'completed' ? { ended_at: new Date().toISOString() } : {}),
              ...(typeof body.durationSeconds === 'number'
                ? { duration_seconds: Math.max(found.raw.duration_seconds, body.durationSeconds) }
                : {}),
            }),
          },
        );
        return jsonResponse(mapMeeting(updated.data?.[0] ?? found.raw, null, []), 200, request, env);
      }

      if (request.method === 'DELETE') {
        await supabaseRest(env, `meetings?id=eq.${encodeURIComponent(found.raw.id)}`, {
          method: 'DELETE',
        });
        return jsonResponse({ ok: true }, 200, request, env);
      }
    }

    // POST /api/v1/meetings/:code/participants/:participantId (Host moderation)
    const moderateMatch = path.match(/^\/api\/v1\/meetings\/([^/]+)\/participants\/([^/]+)$/);
    if (moderateMatch && request.method === 'POST') {
      const code = decodeURIComponent(moderateMatch[1]).toLowerCase();
      const participantId = decodeURIComponent(moderateMatch[2]);
      const found = await fetchMeetingWithDetails(env, code);
      if (!found) return jsonResponse({ error: 'Meeting not found' }, 404, request, env);
      if (found.raw.host_id !== authUser.id) {
        return jsonResponse({ error: 'Only the host can moderate participants' }, 403, request, env);
      }

      const body = (await request.json()) as { action?: 'mute' | 'remove' | 'admit' | 'deny' };
      const typeMap: Record<string, SignalingEnvelope['type']> = {
        mute: 'host-mute',
        remove: 'host-remove',
        admit: 'waiting-room-update',
        deny: 'waiting-room-update',
      };
      const envelopeType = body.action ? typeMap[body.action] : undefined;
      if (!envelopeType) {
        return jsonResponse({ error: 'Invalid moderation action' }, 400, request, env);
      }

      const roomStub = env.MEETING_ROOM.get(env.MEETING_ROOM.idFromName(code));
      await roomStub.fetch('https://internal/internal/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: envelopeType,
          meetingId: code,
          fromParticipantId: authUser.id,
          toParticipantId: participantId,
          payload: { action: body.action },
          timestamp: new Date().toISOString(),
        } satisfies SignalingEnvelope),
      });

      return jsonResponse({ ok: true }, 200, request, env);
    }

    // GET /api/v1/notifications
    if (path === '/api/v1/notifications' && request.method === 'GET') {
      const res = await supabaseRest(
        env,
        `notifications?user_id=eq.${encodeURIComponent(authUser.id)}&order=created_at.desc&select=*`,
      );
      return jsonResponse(res.data ?? [], 200, request, env);
    }

    return jsonResponse({ error: 'Not found' }, 404, request, env);
  },
};
