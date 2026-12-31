import type { AuthUser, Env } from './types';

interface JwkKey extends JsonWebKey {
  kid?: string;
  alg?: string;
  kty?: string;
  crv?: string;
}

interface JwtHeader {
  alg?: string;
  kid?: string;
}

interface JwtPayload {
  sub?: string;
  email?: string;
  exp?: number;
  iss?: string;
  user_metadata?: {
    full_name?: string;
    email_verified?: boolean;
  };
}

let cachedJwks: JwkKey[] = [];
let cachedJwksUrl = '';
let cachedJwksAt = 0;
const JWKS_TTL_MS = 10 * 60 * 1000;

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJsonPart<T>(part: string): T | null {
  try {
    const bytes = base64UrlToBytes(part);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

async function getJwksKeys(supabaseUrl: string, forceRefresh = false): Promise<JwkKey[]> {
  const jwksUrl = `${supabaseUrl.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json`;
  const now = Date.now();
  if (!forceRefresh && cachedJwksUrl === jwksUrl && now - cachedJwksAt < JWKS_TTL_MS && cachedJwks.length > 0) {
    return cachedJwks;
  }

  const res = await fetch(jwksUrl, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    return cachedJwks;
  }
  const body = (await res.json()) as { keys?: JwkKey[] };
  if (Array.isArray(body.keys)) {
    cachedJwks = body.keys;
    cachedJwksUrl = jwksUrl;
    cachedJwksAt = now;
  }
  return cachedJwks;
}

async function verifyWithJwks(token: string, supabaseUrl: string): Promise<AuthUser | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeJsonPart<JwtHeader>(headerB64);
  const payload = decodeJsonPart<JwtPayload>(payloadB64);
  if (!header || !payload || !payload.sub) return null;

  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
    return null;
  }

  if (header.alg !== 'ES256') {
    return null;
  }

  let keys = await getJwksKeys(supabaseUrl);
  let matching = keys.find((k) => (!header.kid || k.kid === header.kid) && k.kty === 'EC' && k.crv === 'P-256');
  if (!matching) {
    keys = await getJwksKeys(supabaseUrl, true);
    matching = keys.find((k) => (!header.kid || k.kid === header.kid) && k.kty === 'EC' && k.crv === 'P-256');
  }
  if (!matching) return null;

  const key = await crypto.subtle.importKey(
    'jwk',
    matching,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = base64UrlToBytes(sigB64);
  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    signature.buffer as ArrayBuffer,
    signingInput.buffer as ArrayBuffer,
  );

  if (!valid) return null;

  return {
    id: payload.sub,
    email: payload.email ?? '',
    emailVerified: Boolean(payload.user_metadata?.email_verified ?? true),
    fullName: payload.user_metadata?.full_name,
  };
}

async function verifyWithSupabaseAuthApi(token: string, env: Env): Promise<AuthUser | null> {
  const url = `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`;
  const res = await fetch(url, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return null;

  const user = (await res.json()) as {
    id?: string;
    email?: string;
    email_confirmed_at?: string | null;
    user_metadata?: { full_name?: string };
  };

  if (!user.id) return null;
  return {
    id: user.id,
    email: user.email ?? '',
    emailVerified: Boolean(user.email_confirmed_at),
    fullName: user.user_metadata?.full_name,
  };
}

export async function authenticateRequest(request: Request, env: Env): Promise<AuthUser | null> {
  const authHeader = request.headers.get('Authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const url = new URL(request.url);
  const queryToken = url.searchParams.get('token')?.trim() ?? '';
  const token = bearerToken || queryToken;

  if (!token || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  try {
    const verified = await verifyWithJwks(token, env.SUPABASE_URL);
    if (verified) return verified;
  } catch {
    // Fall back to Supabase Auth API verification below.
  }

  return verifyWithSupabaseAuthApi(token, env);
}
