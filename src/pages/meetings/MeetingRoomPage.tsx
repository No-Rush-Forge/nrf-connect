import {
  Check,
  Copy,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  MoreVertical,
  PhoneOff,
  Settings,
  Shield,
  Users,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChatSidebar } from '../../components/chat/ChatSidebar';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { VideoTile } from '../../components/meetings/VideoTile';
import { ParticipantsPanel } from '../../components/participants/ParticipantsPanel';
import { APP_CONFIG } from '../../config/app.config';
import {
  createInitialMockChat,
  MOCK_REMOTE_PARTICIPANTS,
} from '../../config/mock-data';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  createChatService,
  createSignalingService,
  meetingService,
  notificationService,
  participantService,
  WebRTCManager,
} from '../../services';
import type {
  ChatMessage,
  ConnectionState,
  MeetingRecord,
  Participant,
} from '../../types';
import { cn } from '../../utils/cn';
import { buildMeetingJoinUrl, formatElapsedTimer } from '../../utils/meeting.utils';

interface RoomLocationState {
  displayName?: string;
  micOn?: boolean;
  camOn?: boolean;
  audioDeviceId?: string;
  videoDeviceId?: string;
  meetingTitle?: string;
}

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  idle: 'Idle',
  connecting: 'Connecting',
  connected: 'Connected',
  reconnecting: 'Reconnecting',
  disconnected: 'Local preview',
  failed: 'Connection failed',
};

export function MeetingRoomPage() {
  const { meetingId = 'nrf-482-k91' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, preferences, isMockMode } = useAuth();
  const navState = (location.state ?? {}) as RoomLocationState;

  const [meeting, setMeeting] = useState<MeetingRecord | null>(null);
  const meetingTitle = navState.meetingTitle ?? meeting?.title ?? `Meeting ${meetingId}`;
  useDocumentTitle(meetingTitle);

  const displayName = navState.displayName ?? user?.fullName ?? 'You';
  const [micOn, setMicOn] = useState(navState.micOn ?? !preferences.defaultMicMuted);
  const [camOn, setCamOn] = useState(
    typeof navState.camOn === 'boolean' ? navState.camOn : false,
  );
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const [activePanel, setActivePanel] = useState<'none' | 'chat' | 'participants'>('none');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(true);
  const [showPreviewPeers, setShowPreviewPeers] = useState(isMockMode);
  const [copiedCode, setCopiedCode] = useState(false);

  const [connectionState, setConnectionState] = useState<ConnectionState>(
    isMockMode ? 'disconnected' : 'connecting',
  );
  const [chatConnectionState, setChatConnectionState] = useState<ConnectionState>(
    isMockMode ? 'disconnected' : 'connecting',
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    isMockMode ? createInitialMockChat(meetingId) : [],
  );

  // Mock remote peers are kept strictly labeled for development UI testing.
  const [remotePeers, setRemotePeers] = useState<Participant[]>(() =>
    isMockMode
      ? MOCK_REMOTE_PARTICIPANTS.filter((p) => !p.inWaitingRoom).map((p) => ({
          ...p,
          joinedAt: new Date().toISOString(),
        }))
      : [],
  );
  const [waitingRoom, setWaitingRoom] = useState<Participant[]>(() =>
    isMockMode
      ? MOCK_REMOTE_PARTICIPANTS.filter((p) => p.inWaitingRoom).map((p) => ({
          ...p,
          joinedAt: new Date().toISOString(),
        }))
      : [],
  );

  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [endAllConfirmOpen, setEndAllConfirmOpen] = useState(false);
  const [peerToRemove, setPeerToRemove] = useState<Participant | null>(null);

  const webrtcRef = useRef<WebRTCManager | null>(null);
  const chatServiceRef = useRef<ReturnType<typeof createChatService> | null>(null);

  // Fetch room metadata
  useEffect(() => {
    void meetingService.getMeetingByCode(meetingId).then((res) => {
      if (res.ok && res.data) {
        setMeeting(res.data);
        setWaitingRoomEnabled(res.data.settings.waitingRoomEnabled);
      }
    });
  }, [meetingId]);

  // Duration timer
  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Initialize WebRTCManager + Signaling + Chat transports with full cleanup
  useEffect(() => {
    const localParticipantId = `prt-local-${user?.id ?? 'guest'}`;
    const signaling = createSignalingService();
    const unsubState = signaling.onStateChange((state) => {
      setConnectionState(state);
    });

    const manager = new WebRTCManager(signaling, {
      onRemoteStream: (peerId, stream) => {
        setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
      },
      onPeerRemoved: (peerId) => {
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[peerId];
          return next;
        });
      },
      onPeerConnectionStateChange: (peerId, state) => {
        setRemotePeers((prev) =>
          prev.map((peer) => (peer.id === peerId ? { ...peer, connectionState: state } : peer)),
        );
      },
      onScreenShareStopped: () => {
        setIsScreenSharing(false);
        setScreenStream(null);
      },
      onError: (err) => {
        notificationService.warning('Connection notice', err.message);
      },
    });
    webrtcRef.current = manager;

    const chatAdapter = createChatService();
    chatServiceRef.current = chatAdapter;
    chatAdapter.connect(meetingId, {
      onMessage: (incoming) => {
        setMessages((prev) => [...prev, incoming]);
      },
      onConnectionChange: (state) => {
        setChatConnectionState(state);
      },
    });

    void manager.joinRoom(meetingId, localParticipantId);

    // Attempt real getUserMedia when mic or cam requested.
    if (navState.micOn || navState.camOn) {
      void manager
        .acquireLocalMedia({
          audio: Boolean(navState.micOn),
          video: Boolean(navState.camOn),
          audioDeviceId: navState.audioDeviceId,
          videoDeviceId: navState.videoDeviceId,
        })
        .then((stream) => {
          setLocalStream(stream);
        })
        .catch(() => {
          //Gracefully fall back to avatar tile when browser denies media or no device exists.
          setMicOn(false);
          setCamOn(false);
          notificationService.warning(
            'Media device unavailable',
            'Joined without live camera or microphone stream. Check browser permissions to enable them.',
          );
        });
    }

    return () => {
      unsubState();
      chatAdapter.disconnect();
      manager.dispose();
      webrtcRef.current = null;
      chatServiceRef.current = null;
    };
    // Mount once per meeting room session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetingId]);

  const localParticipant = useMemo<Participant>(
    () => ({
      id: `prt-local-${user?.id ?? 'guest'}`,
      userId: user?.id ?? 'guest',
      name: displayName,
      role: 'host',
      avatarUrl: user?.avatarUrl,
      isLocal: true,
      isMicOn: micOn,
      isCameraOn: camOn,
      isScreenSharing,
      isHandRaised,
      isSpeaking: false,
      connectionState: isMockMode ? 'connected' : connectionState,
      joinedAt: new Date().toISOString(),
      stream: localStream,
    }),
    [user, displayName, micOn, camOn, isScreenSharing, isHandRaised, isMockMode, connectionState, localStream],
  );

  const activeParticipants = useMemo(() => {
    const visibleRemotes = showPreviewPeers ? remotePeers : remotePeers.filter((p) => !isMockMode);
    return [localParticipant, ...visibleRemotes];
  }, [localParticipant, remotePeers, showPreviewPeers, isMockMode]);

  const canModerate = participantService.canModerate(localParticipant);

  const handleToggleMic = useCallback(async () => {
    const next = !micOn;
    const manager = webrtcRef.current;

    if (next && (!localStream || localStream.getAudioTracks().length === 0)) {
      try {
        const stream = await manager?.acquireLocalMedia({
          audio: true,
          video: camOn,
          audioDeviceId: navState.audioDeviceId,
          videoDeviceId: navState.videoDeviceId,
        });
        if (stream) {
          setLocalStream(stream);
        }
        setMicOn(true);
      } catch {
        notificationService.error(
          'Microphone unavailable',
          'Allow microphone permissions in your browser to unmute.',
        );
      }
      return;
    }

    manager?.setAudioEnabled(next);
    setMicOn(next);
  }, [micOn, camOn, localStream, navState.audioDeviceId, navState.videoDeviceId]);

  const handleToggleCam = useCallback(async () => {
    const next = !camOn;
    const manager = webrtcRef.current;

    if (next && (!localStream || localStream.getVideoTracks().length === 0)) {
      try {
        const stream = await manager?.acquireLocalMedia({
          audio: micOn,
          video: true,
          audioDeviceId: navState.audioDeviceId,
          videoDeviceId: navState.videoDeviceId,
        });
        if (stream) {
          setLocalStream(stream);
        }
        setCamOn(true);
      } catch {
        notificationService.error(
          'Camera unavailable',
          'Allow camera permissions in your browser to turn video on.',
        );
      }
      return;
    }

    manager?.setVideoEnabled(next);
    setCamOn(next);
  }, [camOn, micOn, localStream, navState.audioDeviceId, navState.videoDeviceId]);

  const handleToggleScreenShare = useCallback(async () => {
    const manager = webrtcRef.current;
    if (!manager) return;

    if (isScreenSharing) {
      manager.stopScreenShare();
      setIsScreenSharing(false);
      setScreenStream(null);
      notificationService.info('Screen sharing stopped');
      return;
    }

    try {
      const stream = await manager.startScreenShare();
      setScreenStream(stream);
      setIsScreenSharing(true);
      notificationService.success('Screen sharing active');
    } catch {
      notificationService.warning(
        'Screen share cancelled',
        'No screen, window, or tab was selected for sharing.',
      );
    }
  }, [isScreenSharing]);

  const handleSendMessage = useCallback(
    async (content: string) => {
      const adapter = chatServiceRef.current;
      const base: Omit<ChatMessage, 'status'> = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        meetingId,
        senderId: localParticipant.id,
        senderName: displayName,
        senderAvatarUrl: user?.avatarUrl,
        content,
        createdAt: new Date().toISOString(),
        isLocal: true,
      };

      const temp: ChatMessage = { ...base, status: 'sending' };
      setMessages((prev) => [...prev, temp]);

      const delivered = adapter
        ? await adapter.sendMessage(base)
        : ({ ...base, status: 'local-only' } as ChatMessage);

      setMessages((prev) => prev.map((m) => (m.id === temp.id ? delivered : m)));
    },
    [meetingId, localParticipant.id, displayName, user?.avatarUrl],
  );

  const handleCopyInvite = async () => {
    const url = buildMeetingJoinUrl(meetingId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(true);
      notificationService.success('Meeting link copied', meetingId);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      notificationService.info('Copy URL', url);
    }
  };

  const handleMuteParticipant = async (participantId: string) => {
    await participantService.muteParticipant(meetingId, participantId);
    setRemotePeers((prev) =>
      prev.map((p) => (p.id === participantId ? { ...p, isMicOn: false, isSpeaking: false } : p)),
    );
    notificationService.info('Participant muted (preview state)');
  };

  const handleConfirmRemove = async () => {
    if (!peerToRemove) return;
    await participantService.removeParticipant(meetingId, peerToRemove.id);
    setRemotePeers((prev) => prev.filter((p) => p.id !== peerToRemove.id));
    notificationService.info('Participant removed', peerToRemove.name);
    setPeerToRemove(null);
  };

  const handleAdmit = async (participantId: string) => {
    const target = waitingRoom.find((p) => p.id === participantId);
    if (!target) return;
    await participantService.admitFromWaitingRoom(meetingId, participantId);
    setWaitingRoom((prev) => prev.filter((p) => p.id !== participantId));
    setRemotePeers((prev) => [
      ...prev,
      { ...target, inWaitingRoom: false, connectionState: 'connected' },
    ]);
    notificationService.success('Admitted to room', target.name);
  };

  const handleDeny = async (participantId: string) => {
    const target = waitingRoom.find((p) => p.id === participantId);
    await participantService.denyFromWaitingRoom(meetingId, participantId);
    setWaitingRoom((prev) => prev.filter((p) => p.id !== participantId));
    if (target) {
      notificationService.info('Removed from waiting room', target.name);
    }
  };

  const handleLeaveConfirmed = () => {
    webrtcRef.current?.dispose();
    chatServiceRef.current?.disconnect();
    setLeaveConfirmOpen(false);
    notificationService.info('Left meeting', meetingTitle);
    navigate('/');
  };

  const handleEndMeetingForAll = async () => {
    await meetingService.updateMeetingStatus(meetingId, 'completed', elapsedSeconds);
    webrtcRef.current?.dispose();
    chatServiceRef.current?.disconnect();
    setEndAllConfirmOpen(false);
    notificationService.success('Meeting ended for everyone', meetingTitle);
    navigate('/history');
  };

  const gridColsClass =
    activeParticipants.length === 1
      ? 'grid-cols-1 max-w-4xl mx-auto'
      : activeParticipants.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : activeParticipants.length === 3
          ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          : 'grid-cols-1 md:grid-cols-2';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-meeting-bg text-meeting-text">
      {/* Top Meeting Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-meeting-border bg-meeting-surface px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-semibold text-meeting-text sm:text-base">
              {meetingTitle}
            </h1>
            <div className="flex items-center gap-2 text-[11px] text-meeting-text-muted">
              <span className="font-mono">{meetingId}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatElapsedTimer(elapsedSeconds)}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="hidden items-center gap-1.5 text-xs text-meeting-text-muted sm:flex">
            <Wifi
              className={cn(
                'h-3.5 w-3.5',
                connectionState === 'connected'
                  ? 'text-success'
                  : connectionState === 'failed'
                    ? 'text-danger'
                    : connectionState === 'reconnecting'
                      ? 'text-warning'
                      : 'text-meeting-text-muted',
              )}
              aria-hidden="true"
            />
            <span>{CONNECTION_LABELS[connectionState]}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-meeting-border bg-meeting-surface-elevated px-3 text-xs font-medium text-meeting-text transition-colors hover:bg-meeting-control-hover"
          >
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{copiedCode ? 'Copied' : 'Copy link'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area + Optional Side Drawer */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto p-3 sm:p-5">
          {isScreenSharing && screenStream ? (
            <div className="grid h-full min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
              <VideoTile
                participant={localParticipant}
                stream={screenStream}
                isScreenTile
                className="min-h-[300px] lg:col-span-9"
              />
              <div className="grid grid-cols-2 gap-3 lg:col-span-3 lg:grid-cols-1 lg:overflow-y-auto">
                {activeParticipants.map((person) => (
                  <VideoTile
                    key={person.id}
                    participant={person}
                    stream={person.isLocal ? localStream : remoteStreams[person.id] ?? null}
                    mirrored={person.isLocal}
                    isPreviewPlaceholder={!person.isLocal && isMockMode}
                    className="min-h-[140px]"
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className={cn('grid h-full w-full flex-1 gap-3 sm:gap-4', gridColsClass)}>
              {activeParticipants.map((person) => (
                <VideoTile
                  key={person.id}
                  participant={person}
                  stream={person.isLocal ? localStream : remoteStreams[person.id] ?? null}
                  mirrored={person.isLocal}
                  isPreviewPlaceholder={!person.isLocal && isMockMode}
                  className="h-full min-h-[220px]"
                />
              ))}
            </div>
          )}
        </main>

        {/* Chat Sidebar */}
        {activePanel === 'chat' && (
          <div className="fixed inset-y-14 right-0 bottom-20 z-30 w-full sm:static sm:inset-auto sm:w-[340px]">
            <ChatSidebar
              messages={messages}
              connectionState={chatConnectionState}
              isMockMode={isMockMode}
              onSendMessage={handleSendMessage}
              onClose={() => setActivePanel('none')}
            />
          </div>
        )}

        {/* Participants Sidebar */}
        {activePanel === 'participants' && (
          <div className="fixed inset-y-14 right-0 bottom-20 z-30 w-full sm:static sm:inset-auto sm:w-[340px]">
            <ParticipantsPanel
              participants={activeParticipants}
              waitingRoom={waitingRoom}
              canModerate={canModerate}
              waitingRoomEnabled={waitingRoomEnabled}
              onMuteParticipant={(id) => void handleMuteParticipant(id)}
              onRequestRemoveParticipant={(person) => setPeerToRemove(person)}
              onAdmitParticipant={(id) => void handleAdmit(id)}
              onDenyParticipant={(id) => void handleDeny(id)}
              onClose={() => setActivePanel('none')}
            />
          </div>
        )}
      </div>

      {/* Bottom Meeting Toolbar — 8 Primary Controls */}
      <footer className="relative flex h-20 shrink-0 items-center justify-center border-t border-meeting-border bg-meeting-surface px-3 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* 1. Microphone */}
          <button
            type="button"
            onClick={() => void handleToggleMic()}
            aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
            title={micOn ? 'Mute microphone' : 'Unmute microphone'}
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-full text-meeting-text transition-colors sm:h-12 sm:w-12',
              micOn
                ? 'bg-meeting-control hover:bg-meeting-control-hover'
                : 'bg-meeting-control-off text-primary-foreground hover:bg-meeting-control-off-hover',
            )}
          >
            {micOn ? (
              <Mic className="h-5 w-5" aria-hidden="true" />
            ) : (
              <MicOff className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          {/* 2. Camera */}
          <button
            type="button"
            onClick={() => void handleToggleCam()}
            aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
            title={camOn ? 'Turn camera off' : 'Turn camera on'}
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-full text-meeting-text transition-colors sm:h-12 sm:w-12',
              camOn
                ? 'bg-meeting-control hover:bg-meeting-control-hover'
                : 'bg-meeting-control-off text-primary-foreground hover:bg-meeting-control-off-hover',
            )}
          >
            {camOn ? (
              <Video className="h-5 w-5" aria-hidden="true" />
            ) : (
              <VideoOff className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          {/* 3. Share Screen */}
          <button
            type="button"
            onClick={() => void handleToggleScreenShare()}
            aria-label={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
            title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12',
              isScreenSharing
                ? 'bg-meeting-control-active text-primary-foreground'
                : 'bg-meeting-control text-meeting-text hover:bg-meeting-control-hover',
            )}
          >
            {isScreenSharing ? (
              <MonitorOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <MonitorUp className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          {/* 4. Open Chat */}
          <button
            type="button"
            onClick={() => setActivePanel((prev) => (prev === 'chat' ? 'none' : 'chat'))}
            aria-label="Toggle chat panel"
            aria-pressed={activePanel === 'chat'}
            title="Chat"
            className={cn(
              'relative flex h-11 w-11 items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12',
              activePanel === 'chat'
                ? 'bg-meeting-control-active text-primary-foreground'
                : 'bg-meeting-control text-meeting-text hover:bg-meeting-control-hover',
            )}
          >
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </button>

          {/* 5. View Participants */}
          <button
            type="button"
            onClick={() =>
              setActivePanel((prev) => (prev === 'participants' ? 'none' : 'participants'))
            }
            aria-label="Toggle participants panel"
            aria-pressed={activePanel === 'participants'}
            title="Participants"
            className={cn(
              'relative flex h-11 w-11 items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12',
              activePanel === 'participants'
                ? 'bg-meeting-control-active text-primary-foreground'
                : 'bg-meeting-control text-meeting-text hover:bg-meeting-control-hover',
            )}
          >
            <Users className="h-5 w-5" aria-hidden="true" />
            <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
              {activeParticipants.length}
            </span>
          </button>

          {/* 6. Raise Hand */}
          <button
            type="button"
            onClick={() => {
              const next = !isHandRaised;
              setIsHandRaised(next);
              notificationService.info(next ? 'You raised your hand' : 'Hand lowered');
            }}
            aria-label={isHandRaised ? 'Lower hand' : 'Raise hand'}
            aria-pressed={isHandRaised}
            title={isHandRaised ? 'Lower hand' : 'Raise hand'}
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12',
              isHandRaised
                ? 'bg-warning text-text-inverse'
                : 'bg-meeting-control text-meeting-text hover:bg-meeting-control-hover',
            )}
          >
            <Hand className="h-5 w-5" aria-hidden="true" />
          </button>

          {/* 7. More Options */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              aria-label="More meeting options"
              aria-expanded={moreMenuOpen}
              title="More options"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-meeting-control text-meeting-text transition-colors hover:bg-meeting-control-hover sm:h-12 sm:w-12"
            >
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </button>

            {moreMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMoreMenuOpen(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  className="absolute right-0 bottom-14 z-50 w-60 overflow-hidden rounded-xl border border-meeting-border bg-meeting-surface-elevated p-1.5 text-sm text-meeting-text shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void handleCopyInvite();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-meeting-control-hover"
                  >
                    <Copy className="h-4 w-4 text-meeting-text-muted" aria-hidden="true" />
                    <span>Copy invite link</span>
                  </button>
                  {canModerate && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setWaitingRoomEnabled((prev) => !prev);
                        setMoreMenuOpen(false);
                        notificationService.info(
                          !waitingRoomEnabled ? 'Waiting room enabled' : 'Waiting room disabled',
                        );
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-meeting-control-hover"
                    >
                      <Shield className="h-4 w-4 text-meeting-text-muted" aria-hidden="true" />
                      <span>
                        {waitingRoomEnabled ? 'Disable waiting room' : 'Enable waiting room'}
                      </span>
                    </button>
                  )}
                  {isMockMode && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowPreviewPeers((prev) => !prev);
                        setMoreMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-meeting-control-hover"
                    >
                      <Users className="h-4 w-4 text-meeting-text-muted" aria-hidden="true" />
                      <span>
                        {showPreviewPeers ? 'Hide preview tiles' : 'Show preview tiles'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-meeting-control-hover"
                  >
                    <Settings className="h-4 w-4 text-meeting-text-muted" aria-hidden="true" />
                    <span>Audio &amp; video settings</span>
                  </button>
                  {canModerate && (
                    <>
                      <div className="my-1 border-t border-meeting-border" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setEndAllConfirmOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-danger hover:bg-meeting-control-hover"
                      >
                        <PhoneOff className="h-4 w-4" aria-hidden="true" />
                        <span>End meeting for everyone</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* 8. Leave Meeting */}
          <button
            type="button"
            onClick={() => setLeaveConfirmOpen(true)}
            aria-label="Leave meeting"
            title="Leave meeting"
            className="ml-1 flex h-11 items-center gap-2 rounded-full bg-meeting-control-off px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-meeting-control-off-hover sm:h-12 sm:px-5"
          >
            <PhoneOff className="h-5 w-5" aria-hidden="true" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>

        {/* Subtle room capacity indicator on wide desktop */}
        <p className="absolute right-6 hidden text-xs text-meeting-text-muted lg:block">
          {activeParticipants.length} / {APP_CONFIG.maxPeerParticipants} peer slots
        </p>
      </footer>

      {/* Leave confirmation modal */}
      <Modal
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        title="Leave this meeting?"
        description="Your camera and microphone tracks will be released immediately."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setLeaveConfirmOpen(false)}>
              Stay in room
            </Button>
            <Button variant="danger" onClick={handleLeaveConfirmed}>
              Leave meeting
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          You can rejoin anytime using room code{' '}
          <span className="font-mono font-medium text-text-primary">{meetingId}</span>.
        </p>
      </Modal>

      {/* End for everyone modal */}
      <Modal
        open={endAllConfirmOpen}
        onClose={() => setEndAllConfirmOpen(false)}
        title="End meeting for everyone?"
        description="This closes the room and records the session duration in meeting history."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEndAllConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void handleEndMeetingForAll()}>
              End for everyone
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          In production, Cloudflare Durable Objects will broadcast a room termination event and
          disconnect all peer connections.
        </p>
      </Modal>

      {/* Remove participant modal */}
      <Modal
        open={Boolean(peerToRemove)}
        onClose={() => setPeerToRemove(null)}
        title={`Remove ${peerToRemove?.name ?? 'participant'}?`}
        description="They will be removed from this meeting room."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPeerToRemove(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void handleConfirmRemove()}>
              Remove participant
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          Server-side authorization on Cloudflare Workers will enforce this host control in live
          sessions.
        </p>
      </Modal>
    </div>
  );
}
