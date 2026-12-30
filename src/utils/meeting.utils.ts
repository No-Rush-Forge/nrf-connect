import type {
  MeetingHistoryQuery,
  MeetingRecord,
  PaginatedResult,
} from '../types';

const CODE_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';

/**
 * Generates a human-friendly room code in the format `nrf-xxx-xxx`.
 */
export function generateMeetingCode(seedRandom: () => number = Math.random): string {
  const part = (length: number): string => {
    let out = '';
    for (let i = 0; i < length; i += 1) {
      const idx = Math.floor(seedRandom() * CODE_CHARS.length);
      out += CODE_CHARS[Math.min(idx, CODE_CHARS.length - 1)];
    }
    return out;
  };
  return `nrf-${part(3)}-${part(3)}`;
}

/**
 * Extracts and normalizes a meeting code from either a raw ID or a full URL.
 * Returns null if the input does not match a valid meeting identifier.
 */
export function parseMeetingIdentifier(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Attempt URL extraction first when input looks like a URL or path.
  if (trimmed.includes('/') || trimmed.includes('://')) {
    try {
      const normalized = trimmed.startsWith('http')
        ? trimmed
        : `https://placeholder.local/${trimmed.replace(/^\/+/, '')}`;
      const url = new URL(normalized);
      const segments = url.pathname.split('/').filter(Boolean);
      const lastSegment = segments[segments.length - 1] ?? '';
      return isValidMeetingCode(lastSegment) ? lastSegment.toLowerCase() : null;
    } catch {
      return null;
    }
  }

  const normalized = trimmed.toLowerCase();
  return isValidMeetingCode(normalized) ? normalized : null;
}

export function isValidMeetingCode(code: string): boolean {
  const normalized = code.trim().toLowerCase();
  return /^[a-z0-9]{2,8}(-[a-z0-9]{2,8}){1,3}$/.test(normalized);
}

export function buildMeetingJoinUrl(code: string, origin?: string): string {
  const base =
    origin ??
    (typeof window !== 'undefined' ? window.location.origin : 'https://connect.norushforge.com');
  return `${base.replace(/\/$/, '')}/meetings/join/${encodeURIComponent(code)}`;
}

/**
 * Formats seconds into `MM:SS` or `HH:MM:SS` for meeting timers.
 */
export function formatElapsedTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formats seconds into readable compact duration (`47m`, `1h 05m`, `—`).
 */
export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe === 0) return '—';
  const totalMinutes = Math.round(safe / 60);
  if (totalMinutes < 1) return '< 1m';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatTimeLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatDateTimeLabel(iso?: string): string {
  if (!iso) return 'Instant session';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatRelativeDate(iso)} · ${formatTimeLabel(iso)}`;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Filters, sorts, and paginates meeting history records deterministically.
 */
export function queryMeetingHistory(
  records: MeetingRecord[],
  query: MeetingHistoryQuery,
): PaginatedResult<MeetingRecord> {
  const term = query.search.trim().toLowerCase();

  const filtered = records.filter((item) => {
    if (query.status !== 'all' && item.status !== query.status) {
      return false;
    }
    if (!term) return true;
    const haystack = [
      item.title,
      item.code,
      item.hostName,
      item.description,
      ...item.participantNames,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(term);
  });

  const sorted = [...filtered].sort((a, b) => {
    const timeA = new Date(a.startedAt ?? a.scheduledFor ?? a.createdAt).getTime();
    const timeB = new Date(b.startedAt ?? b.scheduledFor ?? b.createdAt).getTime();
    switch (query.sortBy) {
      case 'date-asc':
        return timeA - timeB;
      case 'duration-desc':
        return b.durationSeconds - a.durationSeconds;
      case 'title-asc':
        return a.title.localeCompare(b.title);
      case 'date-desc':
      default:
        return timeB - timeA;
    }
  });

  const pageSize = Math.max(1, query.pageSize);
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, query.page), totalPages);
  const start = (safePage - 1) * pageSize;
  const items = sorted.slice(start, start + pageSize);

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}
