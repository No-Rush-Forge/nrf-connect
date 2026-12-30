import { Hand, MicOff, MonitorUp, Shield } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Participant } from '../../types';
import { cn } from '../../utils/cn';
import { Avatar } from '../common/Avatar';

interface VideoTileProps {
  participant: Participant;
  stream?: MediaStream | null;
  mirrored?: boolean;
  isScreenTile?: boolean;
  isPreviewPlaceholder?: boolean;
  className?: string;
}

export function VideoTile({
  participant,
  stream,
  mirrored = false,
  isScreenTile = false,
  isPreviewPlaceholder = false,
  className,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
    } else {
      el.srcObject = null;
    }
  }, [stream]);

  const showVideo = Boolean(stream) && (isScreenTile || participant.isCameraOn);

  return (
    <div
      className={cn(
        'relative flex min-h-[180px] items-center justify-center overflow-hidden rounded-2xl border bg-meeting-surface transition-all duration-200',
        participant.isSpeaking && !isScreenTile
          ? 'border-meeting-speaker-ring ring-2 ring-meeting-speaker-ring/60'
          : 'border-meeting-border',
        className,
      )}
    >
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          muted={participant.isLocal}
          playsInline
          className={cn(
            'h-full w-full',
            isScreenTile ? 'bg-meeting-bg object-contain' : 'object-cover',
            mirrored && !isScreenTile && '-scale-x-100',
          )}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 px-4 py-6 text-center">
          <Avatar name={participant.name} src={participant.avatarUrl} size="xl" />
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-meeting-text">{participant.name}</p>
            <p className="text-xs text-meeting-text-muted">
              {isPreviewPlaceholder
                ? 'Preview tile · awaiting signaling'
                : participant.isCameraOn
                  ? 'Video connecting...'
                  : 'Camera off'}
            </p>
          </div>
        </div>
      )}

      {/* Top right status indicator */}
      {participant.isHandRaised && !isScreenTile && (
        <div
          className="meeting-glass absolute top-3 right-3 flex items-center gap-1.5 rounded-lg border border-warning/40 px-2.5 py-1 text-xs font-medium text-warning"
          aria-label={`${participant.name} raised hand`}
        >
          <Hand className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hand raised</span>
        </div>
      )}

      {isScreenTile && (
        <div className="meeting-glass absolute top-3 left-3 flex items-center gap-1.5 rounded-lg border border-meeting-border px-2.5 py-1 text-xs font-medium text-meeting-text">
          <MonitorUp className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Presenting screen</span>
        </div>
      )}

      {/* Bottom measured gradient scrim overlay */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-meeting-scrim via-meeting-scrim/40 to-transparent"
        aria-hidden="true"
      />
      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-meeting-text">
          <span className="truncate">
            {participant.name}
            {participant.isLocal ? ' (You)' : ''}
          </span>
          {participant.role === 'host' && !isScreenTile && (
            <Shield className="h-3.5 w-3.5 shrink-0 text-accent" aria-label="Host" />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!participant.isMicOn && !isScreenTile && (
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full bg-meeting-control-off text-primary-foreground"
              aria-label="Muted"
            >
              <MicOff className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
