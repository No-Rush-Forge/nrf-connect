import {
  ArrowRight,
  Calendar,
  Clock,
  LogIn,
  Plus,
  Settings,
  Users,
  Video,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '../../components/common/Avatar';
import { Button, buttonClasses } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { meetingService } from '../../services';
import type { ActivityItem, MeetingRecord } from '../../types';
import {
  formatDateTimeLabel,
  formatDurationCompact,
  formatRelativeDate,
  parseMeetingIdentifier,
} from '../../utils/meeting.utils';

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const navigate = useNavigate();
  const { user, isMockMode } = useAuth();
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = await meetingService.listMeetings();
      if (!active) return;
      if (result.ok && result.data) {
        setMeetings(result.data);
      }
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const stats = meetingService.getDashboardStats(meetings);
  const activity: ActivityItem[] = meetingService.getRecentActivity();
  const upcoming = meetings.filter((m) => m.status === 'upcoming').slice(0, 4);
  const recent = meetings.filter((m) => m.status === 'completed').slice(0, 4);

  const handleQuickJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const code = parseMeetingIdentifier(joinInput);
    if (!code) {
      setJoinError('Enter a valid meeting code (e.g. nrf-482-k91) or invite URL.');
      return;
    }
    setJoinError(null);
    navigate(`/meetings/join/${encodeURIComponent(code)}`);
  };

  const firstName = user?.fullName.split(' ')[0] ?? 'there';

  return (
    <div className="space-y-8">
      {/* Hero Welcome & Quick Actions */}
      <section className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 sm:p-8 lg:flex-row lg:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
            <span>{user?.organization ?? 'NoRush Forge'}</span>
            <span aria-hidden="true">·</span>
            <span>Peer-to-peer rooms (2–4 participants)</span>
            {isMockMode && (
              <>
                <span aria-hidden="true">·</span>
                <span>Mock data</span>
              </>
            )}
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
            Good to see you, {firstName}.
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-text-secondary">
            Start an instant consultation, review upcoming client sessions, or configure your audio
            and video devices before entering a room.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/meetings/create" className={buttonClasses({ size: 'md' })}>
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Create meeting</span>
            </Link>
            <Link
              to="/meetings/join"
              className={buttonClasses({ variant: 'secondary', size: 'md' })}
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Join meeting</span>
            </Link>
            <Link
              to="/settings"
              className={buttonClasses({ variant: 'ghost', size: 'md' })}
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Device settings</span>
            </Link>
          </div>
        </div>

        {/* Inline quick join form */}
        <form
          onSubmit={handleQuickJoin}
          className="w-full shrink-0 space-y-2 rounded-xl border border-border bg-surface-secondary/60 p-4 lg:w-[320px]"
        >
          <label
            htmlFor="dashboard-quick-join"
            className="block text-xs font-medium text-text-primary"
          >
            Enter meeting code or link
          </label>
          <div className="flex gap-2">
            <input
              id="dashboard-quick-join"
              type="text"
              placeholder="nrf-482-k91"
              value={joinInput}
              onChange={(e) => {
                setJoinInput(e.target.value);
                if (joinError) setJoinError(null);
              }}
              className="h-10 min-w-0 flex-1 rounded-lg border border-input-border bg-input-bg px-3 font-mono text-xs text-text-primary focus:border-border-focus focus:outline-none"
            />
            <Button type="submit" size="md" variant="secondary">
              Join
            </Button>
          </div>
          {joinError && <p className="text-xs font-medium text-danger">{joinError}</p>}
        </form>
      </section>

      {/* Statistics row */}
      <section aria-label="Meeting statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Meetings this week',
            value: String(stats.meetingsThisWeek),
            meta: 'Workspace total',
            icon: Video,
          },
          {
            label: 'Upcoming scheduled',
            value: String(stats.upcomingScheduled),
            meta: 'Next 7 days',
            icon: Calendar,
          },
          {
            label: 'Total minutes this month',
            value: stats.totalMinutesThisMonth.toLocaleString(),
            meta: 'Across client & internal calls',
            icon: Clock,
          },
          {
            label: 'Average room size',
            value: String(stats.averageParticipants),
            meta: 'Target 2–4 participants',
            icon: Users,
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
            >
              <div className="flex items-center justify-between text-text-muted">
                <span className="text-xs font-medium">{metric.label}</span>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold tracking-tight text-text-primary tabular-nums">
                {loading ? '—' : metric.value}
              </p>
              <p className="mt-1 text-xs text-text-muted">{metric.meta}</p>
            </div>
          );
        })}
      </section>

      {/* Main two-column grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Upcoming meetings */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-text-primary">
              Upcoming meetings
            </h3>
            <Link
              to="/meetings"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-xl border border-border bg-surface"
                />
              ))}
            </div>
          ) : upcoming.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-6 w-6" aria-hidden="true" />}
              title="No upcoming meetings"
              description="Schedule a client onboarding call or launch an instant meeting room."
              action={
                <Link to="/meetings/create" className={buttonClasses({ size: 'sm' })}>
                  Create meeting
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
              {upcoming.map((meeting) => (
                <div
                  key={meeting.id}
                  className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-surface-secondary/50 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <h4 className="truncate font-display text-sm font-semibold text-text-primary sm:text-base">
                      {meeting.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted tabular-nums">
                      <span>{formatDateTimeLabel(meeting.scheduledFor)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{meeting.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>Host: {meeting.hostName}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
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
                    <Link
                      to={`/meetings/join/${encodeURIComponent(meeting.code)}`}
                      className={buttonClasses({ size: 'sm', variant: 'primary' })}
                    >
                      Enter
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent activity & profile card */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-text-primary">
              Recent activity
            </h3>
            <Link
              to="/history"
              className="text-xs font-medium text-primary hover:underline"
            >
              History
            </Link>
          </div>
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
            {activity.map((item) => (
              <div key={item.id} className="space-y-1 p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-text-primary">{item.title}</p>
                  <span className="shrink-0 text-xs text-text-muted tabular-nums">
                    {formatRelativeDate(item.timestamp)}
                  </span>
                </div>
                <p className="text-xs text-text-secondary">
                  {item.detail}
                  {item.meetingCode ? ` · ${item.meetingCode}` : ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent completed meetings */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-text-primary">
            Recent meetings
          </h3>
          <Link to="/history" className="text-xs font-medium text-primary hover:underline">
            View full history
          </Link>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border bg-surface-secondary/60 text-xs font-medium text-text-secondary">
              <tr>
                <th className="px-5 py-3">Meeting</th>
                <th className="px-5 py-3">Meeting ID</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3 text-right">Duration</th>
                <th className="px-5 py-3 text-right">Participants</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recent.map((meeting) => (
                <tr
                  key={meeting.id}
                  onClick={() => navigate(`/history?selected=${encodeURIComponent(meeting.code)}`)}
                  className="cursor-pointer transition-colors hover:bg-surface-secondary/50"
                >
                  <td className="px-5 py-3.5 font-medium text-text-primary">{meeting.title}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-text-secondary">
                    {meeting.code}
                  </td>
                  <td className="px-5 py-3.5 text-text-secondary tabular-nums">
                    {formatRelativeDate(meeting.startedAt ?? meeting.createdAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-text-secondary tabular-nums">
                    {formatDurationCompact(meeting.durationSeconds)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-text-secondary tabular-nums">
                    {meeting.participantsCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
