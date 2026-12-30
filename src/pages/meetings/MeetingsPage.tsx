import { Calendar, Copy, LogIn, Plus, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../../components/common/Avatar';
import { Button, buttonClasses } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { meetingService, notificationService } from '../../services';
import type { MeetingRecord } from '../../types';
import {
  buildMeetingJoinUrl,
  formatDateTimeLabel,
} from '../../utils/meeting.utils';

export function MeetingsPage() {
  useDocumentTitle('Meetings');
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'upcoming' | 'live' | 'all'>('upcoming');

  useEffect(() => {
    let active = true;
    void meetingService.listMeetings().then((res) => {
      if (!active) return;
      if (res.ok && res.data) setMeetings(res.data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const visible = meetings.filter((m) => {
    if (tab === 'upcoming') return m.status === 'upcoming';
    if (tab === 'live') return m.status === 'live';
    return m.status === 'upcoming' || m.status === 'live';
  });

  const handleCopyLink = async (code: string) => {
    const url = buildMeetingJoinUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      notificationService.success('Invite link copied', code);
    } catch {
      notificationService.info('Meeting URL ready', url);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-text-primary">
            Meetings
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Manage upcoming client consultations and launch active rooms.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/meetings/join"
            className={buttonClasses({ variant: 'secondary' })}
          >
            <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Join meeting</span>
          </Link>
          <Link to="/meetings/create" className={buttonClasses()}>
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create meeting</span>
          </Link>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="inline-flex rounded-xl border border-border bg-surface p-1">
        {(
          [
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'live', label: 'Active rooms' },
            { id: 'all', label: 'All open' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === item.id
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-6 w-6" aria-hidden="true" />}
          title={tab === 'live' ? 'No active rooms right now' : 'No meetings scheduled'}
          description="Create an instant room or schedule an upcoming client discussion."
          action={
            <Link to="/meetings/create" className={buttonClasses()}>
              <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Create meeting</span>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visible.map((meeting) => (
            <article
              key={meeting.id}
              className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-text-muted tabular-nums">
                  <span className="capitalize">{meeting.status}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTimeLabel(meeting.scheduledFor)}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-text-primary">
                  {meeting.title}
                </h3>
                {meeting.description && (
                  <p className="line-clamp-2 text-sm text-text-secondary">{meeting.description}</p>
                )}
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2" aria-hidden="true">
                      {meeting.participantNames.slice(0, 3).map((name, idx) => (
                        <Avatar
                          key={name}
                          name={name}
                          src={meeting.participantAvatars[idx]}
                          size="xs"
                          className="ring-2 ring-surface"
                        />
                      ))}
                    </div>
                    <span className="text-xs text-text-muted">
                      {meeting.participantsCount} invited
                    </span>
                  </div>
                  <span className="font-mono text-xs text-text-secondary">{meeting.code}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/meetings/join/${encodeURIComponent(meeting.code)}`}
                    className={buttonClasses({ size: 'sm', className: 'flex-1' })}
                  >
                    Enter lobby
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopyLink(meeting.code)}
                    leftIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Copy link
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
