import {
  AlertTriangle,
  ArrowRight,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { InputField, SelectField } from '../../components/common/Input';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useMediaDevices } from '../../hooks/useMediaDevices';
import { meetingService } from '../../services';
import type { MeetingRecord } from '../../types';
import { cn } from '../../utils/cn';
import { parseMeetingIdentifier } from '../../utils/meeting.utils';

export function JoinMeetingPage() {
  const { meetingId: routeMeetingId } = useParams();
  const navigate = useNavigate();
  const { user, preferences } = useAuth();
  const { audioInputs, videoInputs, cameraPermission, micPermission, refreshDevices } =
    useMediaDevices();

  useDocumentTitle(routeMeetingId ? 'Pre-join check' : 'Join meeting');

  const [codeInput, setCodeInput] = useState(routeMeetingId ?? '');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [meeting, setMeeting] = useState<MeetingRecord | null>(null);

  const [displayName, setDisplayName] = useState(user?.fullName ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [selectedMic, setSelectedMic] = useState(preferences.defaultAudioInputId);
  const [selectedCam, setSelectedCam] = useState(preferences.defaultVideoInputId);
  const [micOn, setMicOn] = useState(!preferences.defaultMicMuted);
  const [camOn, setCamOn] = useState(!preferences.defaultCameraOff);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [hasLivePreview, setHasLivePreview] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!routeMeetingId) {
      setMeeting(null);
      return;
    }
    setCodeInput(routeMeetingId);
    void meetingService.getMeetingByCode(routeMeetingId).then((res) => {
      if (res.ok && res.data) {
        setMeeting(res.data);
      }
    });
  }, [routeMeetingId]);

  const stopPreviewStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setHasLivePreview(false);
  };

  useEffect(() => {
    let cancelled = false;
    const startCamera = async () => {
      if (!routeMeetingId || !camOn) {
        stopPreviewStream();
        return;
      }
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMediaError('Camera preview is not supported in this browser.');
        return;
      }
      try {
        setMediaError(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: selectedCam ? { deviceId: { exact: selectedCam } } : true,
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setHasLivePreview(true);
        await refreshDevices();
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Enable camera access in your browser site settings.'
            : 'No available camera detected. You can still join with audio or camera off.';
        setMediaError(message);
        setHasLivePreview(false);
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      stopPreviewStream();
    };
  }, [routeMeetingId, camOn, selectedCam, refreshDevices]);

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseMeetingIdentifier(codeInput);
    if (!parsed) {
      setCodeError('Enter a valid meeting code (for example nrf-482-k91) or joining URL.');
      return;
    }
    setCodeError(null);
    navigate(`/meetings/join/${encodeURIComponent(parsed)}`);
  };

  const handleEnterRoom = (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setNameError('Enter the display name participants should see.');
      return;
    }
    setNameError(null);
    stopPreviewStream();
    const code = routeMeetingId ?? parseMeetingIdentifier(codeInput) ?? '';
    navigate(`/meetings/room/${encodeURIComponent(code)}`, {
      state: {
        displayName: displayName.trim(),
        micOn,
        camOn,
        audioDeviceId: selectedMic,
        videoDeviceId: selectedCam,
        meetingTitle: meeting?.title,
      },
    });
  };

  // Step 1: Enter code or URL when no room parameter is present
  if (!routeMeetingId) {
    return (
      <div className="mx-auto max-w-xl space-y-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-text-primary">
            Join a meeting
          </h2>
          <p className="text-sm text-text-secondary">
            Paste a meeting link or enter the room code shared by your host to run a device check
            before joining.
          </p>
        </div>

        <form onSubmit={handleLookupSubmit} noValidate className="space-y-4">
          <InputField
            label="Meeting ID or URL"
            placeholder="nrf-482-k91 or https://.../meetings/join/nrf-482-k91"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              if (codeError) setCodeError(null);
            }}
            error={codeError ?? undefined}
          />
          <Button
            type="submit"
            size="lg"
            className="w-full"
            rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
          >
            Continue to device check
          </Button>
        </form>

        <div className="border-t border-border pt-5 text-xs text-text-muted">
          Quick demo room:{' '}
          <button
            type="button"
            onClick={() => navigate('/meetings/join/nrf-482-k91')}
            className="font-mono font-medium text-primary hover:underline"
          >
            nrf-482-k91
          </button>
        </div>
      </div>
    );
  }

  // Step 2: Pre-join lobby with camera preview & device selectors
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="font-mono text-xs text-text-muted">Room {routeMeetingId}</p>
        <h2 className="font-display text-2xl font-bold tracking-tight text-text-primary">
          {meeting?.title ?? 'Ready to join?'}
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Video preview column */}
        <div className="space-y-4 lg:col-span-7">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-meeting-border bg-meeting-bg">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={cn(
                'h-full w-full -scale-x-100 object-cover',
                (!camOn || !hasLivePreview) && 'hidden',
              )}
            />
            {(!camOn || !hasLivePreview) && (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                <Avatar name={displayName || 'Guest'} src={user?.avatarUrl} size="xl" />
                <p className="text-sm font-medium text-meeting-text">
                  {camOn ? 'Camera preview unavailable' : 'Camera is turned off'}
                </p>
              </div>
            )}

            {/* Quick media toggle buttons */}
            <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setMicOn((prev) => !prev)}
                aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
                className={cn(
                  'flex h-12 w-12 items-center justify-center rounded-full text-primary-foreground transition-colors',
                  micOn
                    ? 'bg-meeting-control/90 hover:bg-meeting-control-hover'
                    : 'bg-meeting-control-off hover:bg-meeting-control-off-hover',
                )}
              >
                {micOn ? (
                  <Mic className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <MicOff className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((prev) => !prev)}
                aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
                className={cn(
                  'flex h-12 w-12 items-center justify-center rounded-full text-primary-foreground transition-colors',
                  camOn
                    ? 'bg-meeting-control/90 hover:bg-meeting-control-hover'
                    : 'bg-meeting-control-off hover:bg-meeting-control-off-hover',
                )}
              >
                {camOn ? (
                  <Video className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <VideoOff className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mediaError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-soft p-3.5 text-xs leading-5 text-warning-foreground"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <span>{mediaError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
            <span>Camera permission: {cameraPermission}</span>
            <span aria-hidden="true">·</span>
            <span>Microphone permission: {micPermission}</span>
          </div>
        </div>

        {/* Lobby configuration form */}
        <form
          onSubmit={handleEnterRoom}
          noValidate
          className="flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 lg:col-span-5"
        >
          <div className="space-y-4">
            <InputField
              label="Display name"
              placeholder="Your name"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (nameError) setNameError(null);
              }}
              error={nameError ?? undefined}
            />
            <SelectField
              label="Microphone"
              value={selectedMic}
              onChange={(e) => setSelectedMic(e.target.value)}
              options={[
                { value: '', label: 'System default microphone' },
                ...audioInputs.map((d) => ({ value: d.deviceId, label: d.label })),
              ]}
            />
            <SelectField
              label="Camera"
              value={selectedCam}
              onChange={(e) => setSelectedCam(e.target.value)}
              options={[
                { value: '', label: 'System default camera' },
                ...videoInputs.map((d) => ({ value: d.deviceId, label: d.label })),
              ]}
            />
          </div>

          <div className="space-y-3 border-t border-border pt-5">
            <Button
              type="submit"
              size="lg"
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              Join meeting
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                stopPreviewStream();
                navigate('/meetings');
              }}
            >
              Back to meetings
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
