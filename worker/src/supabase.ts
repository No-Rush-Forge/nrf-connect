import type { AuthUser, DbMeeting, DbParticipant, DbProfile, Env } from './types';

export async function supabaseRest<T>(
  env: Env,
  path: string,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
  const headers = new Headers(init.headers);
  headers.set('apikey', env.SUPABASE_SERVICE_ROLE_KEY);
  if (!env.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_secret_')) {
    headers.set('Authorization', `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`);
  }
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    const text = await res.text();
    return { ok: false, status: res.status, data: null, error: text || res.statusText };
  }

  if (res.status === 204) {
    return { ok: true, status: res.status, data: null };
  }

  const text = await res.text();
  if (!text) {
    return { ok: true, status: res.status, data: null };
  }

  return { ok: true, status: res.status, data: JSON.parse(text) as T };
}

export function mapProfile(row: DbProfile, emailVerified = true) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    roleTitle: row.role_title,
    organization: row.organization,
    avatarUrl: row.avatar_url ?? undefined,
    timezone: row.timezone,
    createdAt: row.created_at,
    emailVerified,
    visibility: row.visibility,
  };
}

export function mapMeeting(
  row: DbMeeting,
  hostProfile?: DbProfile | null,
  participants: DbParticipant[] = [],
) {
  const names = participants.map((p) => p.display_name).filter(Boolean);
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    type: row.type,
    status: row.status,
    hostId: row.host_id,
    hostName: hostProfile?.full_name || names[0] || 'Host',
    scheduledFor: row.scheduled_for ?? undefined,
    startedAt: row.started_at ?? undefined,
    endedAt: row.ended_at ?? undefined,
    durationSeconds: row.duration_seconds ?? 0,
    participantsCount: Math.max(1, participants.length),
    participantNames: names.length > 0 ? names : [hostProfile?.full_name || 'Host'],
    participantAvatars: [],
    settings: row.settings,
    createdAt: row.created_at,
    notes: row.notes ?? undefined,
  };
}

export async function ensureProfile(env: Env, authUser: AuthUser): Promise<DbProfile | null> {
  const existing = await supabaseRest<DbProfile[]>(
    env,
    `profiles?id=eq.${encodeURIComponent(authUser.id)}&select=*`,
  );
  if (existing.ok && existing.data && existing.data.length > 0) {
    return existing.data[0];
  }

  const fallbackName = authUser.fullName || authUser.email.split('@')[0] || 'NRF Member';
  const created = await supabaseRest<DbProfile[]>(env, 'profiles', {
    method: 'POST',
    headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
    body: JSON.stringify({
      id: authUser.id,
      email: authUser.email,
      full_name: fallbackName,
    }),
  });

  return created.ok && created.data && created.data.length > 0 ? created.data[0] : null;
}
