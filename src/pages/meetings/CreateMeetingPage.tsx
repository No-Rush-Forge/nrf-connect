import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Copy,
  Share2,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, buttonClasses } from '../../components/common/Button';
import { InputField, SelectField, TextareaField } from '../../components/common/Input';
import { Switch } from '../../components/common/Switch';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { meetingService, notificationService } from '../../services';
import type { MeetingAccessLevel, MeetingRecord, MeetingType } from '../../types';
import { cn } from '../../utils/cn';
import { buildMeetingJoinUrl, formatDateTimeLabel } from '../../utils/meeting.utils';
import { validateCreateMeetingForm } from '../../utils/validation.utils';
import type { FieldErrors } from '../../utils/validation.utils';

export function CreateMeetingPage() {
  useDocumentTitle('Create meeting');
  const navigate = useNavigate();
  const { user, preferences } = useAuth();

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<MeetingType>('instant');
  const [scheduledDate, setScheduledDate] = useState(tomorrow);
  const [scheduledTime, setScheduledTime] = useState('14:00');
  const [accessLevel, setAccessLevel] = useState<MeetingAccessLevel>('invite-only');
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(
    preferences.requireWaitingRoomByDefault,
  );
  const [defaultMicMuted, setDefaultMicMuted] = useState(preferences.defaultMicMuted);
  const [defaultCameraOff, setDefaultCameraOff] = useState(preferences.defaultCameraOff);
  const [allowScreenShare, setAllowScreenShare] = useState(true);
  const [allowChat, setAllowChat] = useState(true);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [createdMeeting, setCreatedMeeting] = useState<MeetingRecord | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const input = {
      title,
      description,
      type,
      scheduledDate,
      scheduledTime,
      settings: {
        waitingRoomEnabled,
        defaultMicMuted,
        defaultCameraOff,
        allowScreenShare,
        allowChat,
        accessLevel,
      },
    };

    const nextErrors = validateCreateMeetingForm(input);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await meetingService.createMeeting(input, user);
    setSubmitting(false);

    if (!result.ok || !result.data) {
      notificationService.error('Creation failed', result.error ?? 'Could not create meeting.');
      return;
    }

    setCreatedMeeting(result.data);
    notificationService.success(
      'Meeting created',
      'Room record saved in local development mode.',
    );
  };

  const handleCopyLink = async () => {
    if (!createdMeeting) return;
    const url = buildMeetingJoinUrl(createdMeeting.code);
    try {
      await navigator.clipboard.writeText(url);
      notificationService.success('Joining link copied to clipboard');
    } catch {
      notificationService.info('Copy URL manually', url);
    }
  };

  const handleShareLink = async () => {
    if (!createdMeeting) return;
    const url = buildMeetingJoinUrl(createdMeeting.code);
    if (navigator.share) {
      try {
        await navigator.share({
          title: createdMeeting.title,
          text: `Join "${createdMeeting.title}" on NRF Connect`,
          url,
        });
        return;
      } catch {
        // Fallback to copy if share dialog dismissed or unsupported.
      }
    }
    await handleCopyLink();
  };

  if (createdMeeting) {
    const joinUrl = buildMeetingJoinUrl(createdMeeting.code);
    return (
      <div className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success-soft text-success">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold text-text-primary">
            Meeting ready to share
          </h2>
          <p className="text-sm text-text-secondary">
            {createdMeeting.title} · {formatDateTimeLabel(createdMeeting.scheduledFor)}
          </p>
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-surface-secondary/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <span className="text-xs font-medium text-text-muted">Meeting ID</span>
            <span className="font-mono text-sm font-semibold text-text-primary">
              {createdMeeting.code}
            </span>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="created-join-url" className="block text-xs font-medium text-text-muted">
              Meeting joining link
            </label>
            <input
              id="created-join-url"
              readOnly
              value={joinUrl}
              className="h-10 w-full rounded-lg border border-input-border bg-input-bg px-3 font-mono text-xs text-text-primary"
            />
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCopyLink()}
              leftIcon={<Copy className="h-4 w-4" aria-hidden="true" />}
            >
              Copy link
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleShareLink()}
              leftIcon={<Share2 className="h-4 w-4" aria-hidden="true" />}
            >
              Share link
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button
            variant="ghost"
            onClick={() => {
              setCreatedMeeting(null);
              setTitle('');
              setDescription('');
            }}
          >
            Create another
          </Button>
          <Button
            size="lg"
            onClick={() => navigate(`/meetings/join/${encodeURIComponent(createdMeeting.code)}`)}
            rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
          >
            Enter meeting
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold tracking-tight text-text-primary">
          Create a meeting
        </h2>
        <p className="text-sm text-text-secondary">
          Configure an instant room or schedule a consultation for 2–4 peer participants.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="space-y-6 rounded-2xl border border-border bg-surface p-6 sm:p-8"
      >
        {/* Meeting type selector */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                id: 'instant',
                label: 'Instant meeting',
                desc: 'Start immediately with a shareable room code.',
                icon: Zap,
              },
              {
                id: 'scheduled',
                label: 'Scheduled meeting',
                desc: 'Pick a date and time for upcoming client calls.',
                icon: CalendarClock,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const selected = type === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setType(item.id)}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-4 text-left transition-colors',
                  selected
                    ? 'border-primary bg-primary-soft'
                    : 'border-border bg-surface hover:bg-surface-secondary',
                )}
              >
                <Icon
                  className={cn(
                    'mt-0.5 h-5 w-5 shrink-0',
                    selected ? 'text-primary' : 'text-text-secondary',
                  )}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-text-primary">{item.label}</p>
                  <p className="mt-0.5 text-xs text-text-secondary">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <InputField
          label="Meeting title"
          placeholder="e.g. Client Onboarding — Phase 1 Walkthrough"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
          }}
          error={errors.title}
        />

        <TextareaField
          label="Description (optional)"
          placeholder="Agenda topics, links to review, or preparation notes..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
        />

        {type === 'scheduled' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Meeting date"
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              error={errors.scheduledDate}
            />
            <InputField
              label="Start time"
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              error={errors.scheduledTime}
            />
          </div>
        )}

        <div className="border-t border-border pt-6">
          <SelectField
            label="Participant access"
            value={accessLevel}
            onChange={(e) => setAccessLevel(e.target.value as MeetingAccessLevel)}
            options={[
              { value: 'invite-only', label: 'Invite only — guests wait for approval' },
              { value: 'organization', label: 'NoRush Forge workspace members' },
              { value: 'public', label: 'Anyone with the meeting link' },
            ]}
          />
        </div>

        <div className="space-y-1 border-t border-border pt-5">
          <h3 className="mb-2 font-display text-sm font-semibold text-text-primary">
            Room defaults
          </h3>
          <Switch
            label="Enable waiting room"
            description="Require host approval before new participants enter."
            checked={waitingRoomEnabled}
            onChange={setWaitingRoomEnabled}
          />
          <Switch
            label="Mute participants on entry"
            description="Participants join with microphones muted by default."
            checked={defaultMicMuted}
            onChange={setDefaultMicMuted}
          />
          <Switch
            label="Turn cameras off on entry"
            description="Participants explicitly enable video after joining."
            checked={defaultCameraOff}
            onChange={setDefaultCameraOff}
          />
          <Switch
            label="Allow screen sharing"
            description="Permit attendees to present their screen using getDisplayMedia()."
            checked={allowScreenShare}
            onChange={setAllowScreenShare}
          />
          <Switch
            label="Enable meeting chat"
            description="Allow text chat during the session."
            checked={allowChat}
            onChange={setAllowChat}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
          <Link to="/meetings" className={buttonClasses({ variant: 'ghost' })}>
            Cancel
          </Link>
          <Button type="submit" size="lg" loading={submitting}>
            {type === 'instant' ? 'Create instant meeting' : 'Schedule meeting'}
          </Button>
        </div>
      </form>
    </div>
  );
}
