import assert from 'node:assert/strict';
import test from 'node:test';
import type { MeetingRecord } from '../types';
import {
  formatDurationCompact,
  formatElapsedTimer,
  generateMeetingCode,
  isValidMeetingCode,
  parseMeetingIdentifier,
  queryMeetingHistory,
} from './meeting.utils';

const sampleMeetings: MeetingRecord[] = [
  {
    id: '1',
    code: 'nrf-101-aaa',
    title: 'Beta Onboarding',
    description: 'Client intro',
    type: 'scheduled',
    status: 'completed',
    hostId: 'u1',
    hostName: 'Arjun Mehta',
    startedAt: '2026-10-05T10:00:00.000Z',
    durationSeconds: 1800,
    participantsCount: 3,
    participantNames: ['Arjun Mehta', 'Maya Krishnan', 'Daniel Hoffman'],
    participantAvatars: [],
    settings: {
      waitingRoomEnabled: true,
      defaultMicMuted: false,
      defaultCameraOff: false,
      allowScreenShare: true,
      allowChat: true,
      accessLevel: 'invite-only',
    },
    createdAt: '2026-10-01T10:00:00.000Z',
  },
  {
    id: '2',
    code: 'nrf-202-bbb',
    title: 'Alpha Architecture Sync',
    description: 'Internal design review',
    type: 'instant',
    status: 'upcoming',
    hostId: 'u1',
    hostName: 'Maya Krishnan',
    scheduledFor: '2026-10-09T14:00:00.000Z',
    durationSeconds: 0,
    participantsCount: 2,
    participantNames: ['Maya Krishnan', 'Lin Zhou'],
    participantAvatars: [],
    settings: {
      waitingRoomEnabled: false,
      defaultMicMuted: false,
      defaultCameraOff: false,
      allowScreenShare: true,
      allowChat: true,
      accessLevel: 'organization',
    },
    createdAt: '2026-10-02T10:00:00.000Z',
  },
  {
    id: '3',
    code: 'nrf-303-ccc',
    title: 'Gamma Sprint Review',
    description: 'Progress demonstration',
    type: 'scheduled',
    status: 'completed',
    hostId: 'u1',
    hostName: 'Arjun Mehta',
    startedAt: '2026-10-07T09:00:00.000Z',
    durationSeconds: 3600,
    participantsCount: 4,
    participantNames: ['Arjun Mehta', 'Maya Krishnan', 'Lin Zhou', 'Daniel Hoffman'],
    participantAvatars: [],
    settings: {
      waitingRoomEnabled: true,
      defaultMicMuted: true,
      defaultCameraOff: false,
      allowScreenShare: true,
      allowChat: true,
      accessLevel: 'invite-only',
    },
    createdAt: '2026-10-03T10:00:00.000Z',
  },
];

test('generateMeetingCode produces valid nrf-xxx-xxx format', () => {
  const code = generateMeetingCode(() => 0.12);
  assert.equal(isValidMeetingCode(code), true);
  assert.match(code, /^nrf-[a-z0-9]{3}-[a-z0-9]{3}$/);
});

test('parseMeetingIdentifier extracts code from raw ID and URL', () => {
  assert.equal(parseMeetingIdentifier('NRF-482-K91'), 'nrf-482-k91');
  assert.equal(
    parseMeetingIdentifier('https://connect.norushforge.com/meetings/join/nrf-482-k91'),
    'nrf-482-k91',
  );
  assert.equal(parseMeetingIdentifier('invalid code!'), null);
  assert.equal(parseMeetingIdentifier(''), null);
});

test('formatElapsedTimer handles minutes and hours', () => {
  assert.equal(formatElapsedTimer(0), '00:00');
  assert.equal(formatElapsedTimer(125), '02:05');
  assert.equal(formatElapsedTimer(3661), '01:01:01');
});

test('formatDurationCompact renders compact durations cleanly', () => {
  assert.equal(formatDurationCompact(0), '—');
  assert.equal(formatDurationCompact(18), '< 1m');
  assert.equal(formatDurationCompact(2700), '45m');
  assert.equal(formatDurationCompact(3900), '1h 05m');
});

test('queryMeetingHistory filters, sorts, and paginates deterministically', () => {
  const completedOnly = queryMeetingHistory(sampleMeetings, {
    search: '',
    status: 'completed',
    sortBy: 'duration-desc',
    page: 1,
    pageSize: 1,
  });
  assert.equal(completedOnly.total, 2);
  assert.equal(completedOnly.totalPages, 2);
  assert.equal(completedOnly.items[0].code, 'nrf-303-ccc');

  const searchByParticipant = queryMeetingHistory(sampleMeetings, {
    search: 'lin zhou',
    status: 'all',
    sortBy: 'title-asc',
    page: 1,
    pageSize: 10,
  });
  assert.equal(searchByParticipant.total, 2);
  assert.equal(searchByParticipant.items[0].code, 'nrf-202-bbb');
});
