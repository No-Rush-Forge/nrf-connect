import {
  ChevronLeft,
  ChevronRight,
  History,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { meetingService, notificationService } from '../../services';
import type { MeetingHistoryQuery, MeetingRecord, MeetingStatus } from '../../types';
import {
  formatDurationCompact,
  formatRelativeDate,
  formatTimeLabel,
  queryMeetingHistory,
} from '../../utils/meeting.utils';

const PAGE_SIZE = 6;

const STATUS_LABEL: Record<MeetingStatus, string> = {
  upcoming: 'Upcoming',
  live: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const STATUS_TEXT_CLASS: Record<MeetingStatus, string> = {
  upcoming: 'text-info',
  live: 'text-success',
  completed: 'text-text-secondary',
  cancelled: 'text-danger',
};

export function MeetingHistoryPage() {
  useDocumentTitle('Meeting History');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MeetingStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<MeetingHistoryQuery['sortBy']>('date-desc');
  const [page, setPage] = useState(1);

  const [selectedMeeting, setSelectedMeeting] = useState<MeetingRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MeetingRecord | null>(null);

  useEffect(() => {
    let active = true;
    void meetingService.listMeetings().then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setMeetings(res.data);
        const preselectCode = searchParams.get('selected');
        if (preselectCode) {
          const found = res.data.find((m) => m.code === preselectCode);
          if (found) setSelectedMeeting(found);
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const result = useMemo(
    () =>
      queryMeetingHistory(meetings, {
        search,
        status: statusFilter,
        sortBy,
        page,
        pageSize: PAGE_SIZE,
      }),
    [meetings, search, statusFilter, sortBy, page],
  );

  const handleDeleteConfirm = async () => {
    if (!pendingDelete) return;
    await meetingService.deleteMeeting(pendingDelete.code);
    setMeetings((prev) => prev.filter((m) => m.code !== pendingDelete.code));
    if (selectedMeeting?.code === pendingDelete.code) {
      setSelectedMeeting(null);
    }
    notificationService.success('Record removed', pendingDelete.title);
    setPendingDelete(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-text-primary">
            Meeting history
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Search, filter, sort, and inspect past client sessions and scheduled records.
          </p>
        </div>
        <Button onClick={() => navigate('/meetings/create')}>Create meeting</Button>
      </div>

      {/* Filter & search toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by title, meeting ID, host, or participant..."
            aria-label="Search meeting history"
            className="h-10 w-full rounded-lg border border-input-border bg-input-bg pr-3.5 pl-10 text-sm text-text-primary focus:border-border-focus focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            aria-label="Filter by status"
            onChange={(e) => {
              setStatusFilter(e.target.value as MeetingStatus | 'all');
              setPage(1);
            }}
            className="h-10 rounded-lg border border-input-border bg-input-bg px-3 text-sm text-text-primary focus:border-border-focus focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="upcoming">Upcoming</option>
            <option value="live">Active</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            value={sortBy}
            aria-label="Sort meetings"
            onChange={(e) => {
              setSortBy(e.target.value as MeetingHistoryQuery['sortBy']);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-input-border bg-input-bg px-3 text-sm text-text-primary focus:border-border-focus focus:outline-none"
          >
            <option value="date-desc">Newest first</option>
            <option value="date-asc">Oldest first</option>
            <option value="duration-desc">Longest duration</option>
            <option value="title-asc">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Table view */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl border border-border bg-surface" />
          ))}
        </div>
      ) : result.items.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden="true" />}
          title="No matching meetings"
          description="Try clearing your search query or switching the status filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setPage(1);
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-surface-secondary/60 text-xs font-medium text-text-secondary">
                <tr>
                  <th className="px-5 py-3.5">Meeting</th>
                  <th className="px-5 py-3.5">ID</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Start time</th>
                  <th className="px-5 py-3.5 text-right">Duration</th>
                  <th className="px-5 py-3.5">Participants</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.items.map((meeting) => {
                  const dateIso = meeting.startedAt ?? meeting.scheduledFor ?? meeting.createdAt;
                  return (
                    <tr
                      key={meeting.id}
                      onClick={() => setSelectedMeeting(meeting)}
                      className="cursor-pointer transition-colors hover:bg-surface-secondary/50"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-text-primary">{meeting.title}</p>
                        <p className="text-xs text-text-muted">Host: {meeting.hostName}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-text-secondary">
                        {meeting.code}
                      </td>
                      <td className="px-5 py-3.5 text-text-secondary tabular-nums">
                        {formatRelativeDate(dateIso)}
                      </td>
                      <td className="px-5 py-3.5 text-text-secondary tabular-nums">
                        {formatTimeLabel(dateIso)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-text-secondary tabular-nums">
                        {formatDurationCompact(meeting.durationSeconds)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="flex -space-x-1.5" aria-hidden="true">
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
                          <span className="text-xs text-text-muted tabular-nums">
                            {meeting.participantsCount}
                          </span>
                        </div>
                      </td>
                      <td className={`px-5 py-3.5 text-xs font-medium ${STATUS_TEXT_CLASS[meeting.status]}`}>
                        {STATUS_LABEL[meeting.status]}
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setPendingDelete(meeting)}
                          aria-label={`Delete ${meeting.title}`}
                          className="rounded-md p-1.5 text-text-muted transition-colors hover:bg-surface-secondary hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3.5 text-xs text-text-secondary">
            <span className="tabular-nums">
              Showing {(result.page - 1) * result.pageSize + 1}–
              {Math.min(result.page * result.pageSize, result.total)} of {result.total} meetings
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={result.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
              >
                Previous
              </Button>
              <span className="px-1 font-medium tabular-nums">
                Page {result.page} of {result.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={result.page >= result.totalPages}
                onClick={() => setPage((p) => Math.min(result.totalPages, p + 1))}
                rightIcon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Meeting details modal */}
      <Modal
        open={Boolean(selectedMeeting)}
        onClose={() => {
          setSelectedMeeting(null);
          if (searchParams.has('selected')) {
            searchParams.delete('selected');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={selectedMeeting?.title ?? 'Meeting details'}
        description={
          selectedMeeting
            ? `Room ${selectedMeeting.code} · ${STATUS_LABEL[selectedMeeting.status]}`
            : undefined
        }
        footer={
          selectedMeeting && (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  setPendingDelete(selectedMeeting);
                }}
              >
                Delete record
              </Button>
              <Button
                onClick={() =>
                  navigate(`/meetings/join/${encodeURIComponent(selectedMeeting.code)}`)
                }
              >
                Open room lobby
              </Button>
            </>
          )
        }
      >
        {selectedMeeting && (
          <div className="space-y-5 text-sm">
            {selectedMeeting.description && (
              <p className="leading-relaxed text-text-secondary">{selectedMeeting.description}</p>
            )}
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-surface-secondary/50 p-4 text-xs">
              <div>
                <dt className="text-text-muted">Host</dt>
                <dd className="mt-1 font-medium text-text-primary">{selectedMeeting.hostName}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Duration</dt>
                <dd className="mt-1 font-medium text-text-primary tabular-nums">
                  {formatDurationCompact(selectedMeeting.durationSeconds)}
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Meeting type</dt>
                <dd className="mt-1 font-medium capitalize text-text-primary">
                  {selectedMeeting.type}
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Access policy</dt>
                <dd className="mt-1 font-medium capitalize text-text-primary">
                  {selectedMeeting.settings.accessLevel.replace('-', ' ')}
                </dd>
              </div>
            </dl>
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-text-muted">
                Participants ({selectedMeeting.participantNames.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedMeeting.participantNames.map((name, idx) => (
                  <div
                    key={name}
                    className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-text-primary"
                  >
                    <Avatar name={name} src={selectedMeeting.participantAvatars[idx]} size="xs" />
                    <span>{name}</span>
                  </div>
                ))}
              </div>
            </div>
            {selectedMeeting.notes && (
              <div className="space-y-1 border-t border-border pt-4">
                <h4 className="text-xs font-medium text-text-muted">Session notes</h4>
                <p className="text-sm text-text-secondary">{selectedMeeting.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Delete meeting record?"
        description="This removes the record from your local meeting history."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void handleDeleteConfirm()}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete{' '}
          <span className="font-medium text-text-primary">{pendingDelete?.title}</span>?
        </p>
      </Modal>
    </div>
  );
}
