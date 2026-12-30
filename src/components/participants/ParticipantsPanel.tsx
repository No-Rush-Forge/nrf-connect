import {
  Check,
  Hand,
  Mic,
  MicOff,
  Shield,
  UserMinus,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { Participant } from '../../types';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';

interface ParticipantsPanelProps {
  participants: Participant[];
  waitingRoom: Participant[];
  canModerate: boolean;
  waitingRoomEnabled: boolean;
  onMuteParticipant: (participantId: string) => void;
  onRequestRemoveParticipant: (participant: Participant) => void;
  onAdmitParticipant: (participantId: string) => void;
  onDenyParticipant: (participantId: string) => void;
  onClose: () => void;
}

export function ParticipantsPanel({
  participants,
  waitingRoom,
  canModerate,
  waitingRoomEnabled,
  onMuteParticipant,
  onRequestRemoveParticipant,
  onAdmitParticipant,
  onDenyParticipant,
  onClose,
}: ParticipantsPanelProps) {
  return (
    <aside
      aria-label="Meeting participants"
      className="flex h-full w-full flex-col border-l border-meeting-border bg-meeting-surface text-meeting-text sm:w-[340px]"
    >
      <div className="flex items-center justify-between border-b border-meeting-border px-4 py-3.5">
        <div>
          <h2 className="font-display text-sm font-semibold text-meeting-text">
            Participants ({participants.length})
          </h2>
          <p className="text-xs text-meeting-text-muted">
            Peer-to-peer capacity: 2–4 participants
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close participants panel"
          className="rounded-lg p-1.5 text-meeting-text-muted transition-colors hover:bg-meeting-control-hover hover:text-meeting-text"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {/* Waiting room queue */}
        {canModerate && waitingRoomEnabled && waitingRoom.length > 0 && (
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-warning">
              Waiting room ({waitingRoom.length})
            </h3>
            <div className="space-y-2">
              {waitingRoom.map((guest) => (
                <div
                  key={guest.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-meeting-border bg-meeting-surface-elevated p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={guest.name} src={guest.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-meeting-text">{guest.name}</p>
                      <p className="text-xs text-meeting-text-muted">Requesting entry</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => onAdmitParticipant(guest.id)}
                      aria-label={`Admit ${guest.name}`}
                      leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      Admit
                    </Button>
                    <button
                      type="button"
                      onClick={() => onDenyParticipant(guest.id)}
                      aria-label={`Deny ${guest.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-meeting-border text-meeting-text-muted transition-colors hover:bg-meeting-control-hover hover:text-danger"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active participants */}
        <section className="space-y-2">
          <h3 className="text-xs font-medium text-meeting-text-muted">In this meeting</h3>
          <div className="divide-y divide-meeting-border rounded-xl border border-meeting-border bg-meeting-surface-elevated/70">
            {participants.map((person) => (
              <div key={person.id} className="flex items-center justify-between gap-2 p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={person.name} src={person.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-medium text-meeting-text">
                        {person.name}
                        {person.isLocal ? ' (You)' : ''}
                      </p>
                      {person.isHandRaised && (
                        <Hand
                          className="h-3.5 w-3.5 shrink-0 text-warning"
                          aria-label="Hand raised"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-meeting-text-muted">
                      {person.role === 'host' && (
                        <span className="inline-flex items-center gap-1 text-accent">
                          <Shield className="h-3 w-3" aria-hidden="true" />
                          Host
                        </span>
                      )}
                      {person.role === 'co-host' && <span>Co-host</span>}
                      {person.role === 'participant' && <span>Guest</span>}
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{person.connectionState}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {canModerate && !person.isLocal && person.isMicOn && (
                    <button
                      type="button"
                      onClick={() => onMuteParticipant(person.id)}
                      aria-label={`Mute ${person.name}`}
                      title={`Mute ${person.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-meeting-text-muted transition-colors hover:bg-meeting-control-hover hover:text-meeting-text"
                    >
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {canModerate && !person.isLocal && (
                    <button
                      type="button"
                      onClick={() => onRequestRemoveParticipant(person)}
                      aria-label={`Remove ${person.name}`}
                      title={`Remove ${person.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-meeting-text-muted transition-colors hover:bg-meeting-control-hover hover:text-danger"
                    >
                      <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <span
                    aria-label={person.isMicOn ? 'Microphone on' : 'Microphone muted'}
                    className={
                      person.isMicOn ? 'text-meeting-text-muted' : 'text-danger'
                    }
                  >
                    {person.isMicOn ? (
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <span
                    aria-label={person.isCameraOn ? 'Camera on' : 'Camera off'}
                    className={
                      person.isCameraOn ? 'ml-1 text-meeting-text-muted' : 'ml-1 text-danger'
                    }
                  >
                    {person.isCameraOn ? (
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VideoOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}
