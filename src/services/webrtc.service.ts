import { APP_CONFIG } from '../config/app.config';
import type { ConnectionState, MediaDeviceOption, SignalingEnvelope } from '../types';
import type { ISignalingService } from './signaling.service';

export interface WebRTCCallbacks {
  onRemoteStream?: (peerId: string, stream: MediaStream) => void;
  onPeerRemoved?: (peerId: string) => void;
  onPeerConnectionStateChange?: (peerId: string, state: ConnectionState) => void;
  onScreenShareStopped?: () => void;
  onError?: (error: Error) => void;
}

export interface LocalMediaConstraintsOptions {
  audio: boolean;
  video: boolean;
  audioDeviceId?: string;
  videoDeviceId?: string;
}

/**
 * Extensible peer-to-peer WebRTC manager designed for small meetings
 * (approximately 2–4 participants in a full-mesh topology).
 *
 * Uses native browser APIs (`getUserMedia`, `getDisplayMedia`,
 * `RTCPeerConnection`) with signaling decoupled via `ISignalingService`.
 */
export class WebRTCManager {
  private readonly peers = new Map<string, RTCPeerConnection>();
  private readonly remoteStreams = new Map<string, MediaStream>();
  private localStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private meetingId: string | null = null;
  private localParticipantId: string | null = null;
  private unsubscribeSignaling: (() => void) | null = null;
  private readonly callbacks: WebRTCCallbacks;
  private readonly signaling: ISignalingService;

  constructor(signaling: ISignalingService, callbacks: WebRTCCallbacks = {}) {
    this.signaling = signaling;
    this.callbacks = callbacks;
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  getScreenStream(): MediaStream | null {
    return this.screenStream;
  }

  getRemoteStream(peerId: string): MediaStream | null {
    return this.remoteStreams.get(peerId) ?? null;
  }

  getPeerCount(): number {
    return this.peers.size;
  }

  static async listDevices(): Promise<MediaDeviceOption[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audioinput' || d.kind === 'videoinput' || d.kind === 'audiooutput')
      .map((d, index) => ({
        deviceId: d.deviceId,
        kind: d.kind,
        label:
          d.label ||
          `${d.kind === 'audioinput' ? 'Microphone' : d.kind === 'videoinput' ? 'Camera' : 'Speaker'} ${index + 1}`,
      }));
  }

  async acquireLocalMedia(options: LocalMediaConstraintsOptions): Promise<MediaStream | null> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser does not support camera or microphone access.');
    }

    if (!options.audio && !options.video) {
      return null;
    }

    const constraints: MediaStreamConstraints = {
      audio: options.audio
        ? options.audioDeviceId
          ? { deviceId: { exact: options.audioDeviceId } }
          : true
        : false,
      video: options.video
        ? options.videoDeviceId
          ? { deviceId: { exact: options.videoDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } }
        : false,
    };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.stopStreamTracks(this.localStream);
    this.localStream = stream;
    this.attachLocalTracksToExistingPeers();
    return stream;
  }

  setAudioEnabled(enabled: boolean): void {
    this.localStream?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  setVideoEnabled(enabled: boolean): void {
    this.localStream?.getVideoTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  async startScreenShare(): Promise<MediaStream> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      throw new Error('Screen sharing is not supported in this browser.');
    }

    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 30 } },
      audio: false,
    });

    this.stopStreamTracks(this.screenStream);
    this.screenStream = stream;

    const screenTrack = stream.getVideoTracks()[0];
    if (screenTrack) {
      screenTrack.addEventListener('ended', () => {
        this.stopScreenShare();
        this.callbacks.onScreenShareStopped?.();
      });

      this.peers.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          void sender.replaceTrack(screenTrack);
        }
      });
    }

    return stream;
  }

  stopScreenShare(): void {
    if (!this.screenStream) return;
    this.stopStreamTracks(this.screenStream);
    this.screenStream = null;

    const cameraTrack = this.localStream?.getVideoTracks()[0] ?? null;
    this.peers.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && cameraTrack) {
        void sender.replaceTrack(cameraTrack);
      }
    });
  }

  async joinRoom(meetingId: string, localParticipantId: string): Promise<void> {
    this.meetingId = meetingId;
    this.localParticipantId = localParticipantId;

    this.unsubscribeSignaling?.();
    this.unsubscribeSignaling = this.signaling.onMessage((envelope) => {
      void this.handleSignalingEnvelope(envelope);
    });

    await this.signaling.connect(meetingId, localParticipantId);
  }

  createPeerConnection(peerId: string): RTCPeerConnection {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    if (this.peers.size >= APP_CONFIG.maxPeerParticipants - 1) {
      throw new Error(
        `NRF Connect peer-to-peer rooms currently support up to ${APP_CONFIG.maxPeerParticipants} participants.`,
      );
    }

    const pc = new RTCPeerConnection({
      iceServers: APP_CONFIG.webrtc.iceServers,
    });

    this.localStream?.getTracks().forEach((track) => {
      if (this.localStream) {
        pc.addTrack(track, this.localStream);
      }
    });

    pc.onicecandidate = (event) => {
      if (event.candidate && this.meetingId && this.localParticipantId) {
        this.signaling.send({
          type: 'ice-candidate',
          meetingId: this.meetingId,
          fromParticipantId: this.localParticipantId,
          toParticipantId: peerId,
          payload: { candidate: event.candidate.toJSON() },
        });
      }
    };

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteStream) {
        this.remoteStreams.set(peerId, remoteStream);
        this.callbacks.onRemoteStream?.(peerId, remoteStream);
      }
    };

    pc.onconnectionstatechange = () => {
      const mapped = this.mapPeerState(pc.connectionState);
      this.callbacks.onPeerConnectionStateChange?.(peerId, mapped);
      if (pc.connectionState === 'failed') {
        void this.attemptIceRestart(peerId, pc);
      }
    };

    this.peers.set(peerId, pc);
    return pc;
  }

  async createAndSendOffer(peerId: string): Promise<void> {
    if (!this.meetingId || !this.localParticipantId) return;
    const pc = this.createPeerConnection(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.signaling.send({
      type: 'offer',
      meetingId: this.meetingId,
      fromParticipantId: this.localParticipantId,
      toParticipantId: peerId,
      payload: { sdp: offer },
    });
  }

  removePeer(peerId: string): void {
    const pc = this.peers.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      this.peers.delete(peerId);
    }
    this.remoteStreams.delete(peerId);
    this.callbacks.onPeerRemoved?.(peerId);
  }

  dispose(): void {
    this.unsubscribeSignaling?.();
    this.unsubscribeSignaling = null;
    this.signaling.disconnect();

    Array.from(this.peers.keys()).forEach((peerId) => this.removePeer(peerId));
    this.stopStreamTracks(this.screenStream);
    this.stopStreamTracks(this.localStream);
    this.screenStream = null;
    this.localStream = null;
    this.meetingId = null;
    this.localParticipantId = null;
  }

  private async attemptIceRestart(peerId: string, pc: RTCPeerConnection): Promise<void> {
    if (!this.meetingId || !this.localParticipantId) return;
    try {
      this.callbacks.onPeerConnectionStateChange?.(peerId, 'reconnecting');
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(offer);
      this.signaling.send({
        type: 'offer',
        meetingId: this.meetingId,
        fromParticipantId: this.localParticipantId,
        toParticipantId: peerId,
        payload: { sdp: offer, iceRestart: true },
      });
    } catch (err) {
      this.callbacks.onError?.(
        err instanceof Error ? err : new Error('Unable to reconnect peer session.'),
      );
    }
  }

  private async handleSignalingEnvelope(envelope: SignalingEnvelope): Promise<void> {
    if (!this.meetingId || !this.localParticipantId) return;
    const peerId = envelope.fromParticipantId;
    if (!peerId || peerId === this.localParticipantId) return;

    try {
      switch (envelope.type) {
        case 'join': {
          await this.createAndSendOffer(peerId);
          break;
        }
        case 'offer': {
          const sdp = envelope.payload?.sdp as RTCSessionDescriptionInit | undefined;
          if (!sdp) return;
          const pc = this.createPeerConnection(peerId);
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.signaling.send({
            type: 'answer',
            meetingId: this.meetingId,
            fromParticipantId: this.localParticipantId,
            toParticipantId: peerId,
            payload: { sdp: answer },
          });
          break;
        }
        case 'answer': {
          const sdp = envelope.payload?.sdp as RTCSessionDescriptionInit | undefined;
          const pc = this.peers.get(peerId);
          if (sdp && pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          }
          break;
        }
        case 'ice-candidate': {
          const candidate = envelope.payload?.candidate as RTCIceCandidateInit | undefined;
          const pc = this.peers.get(peerId);
          if (candidate && pc) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
          break;
        }
        case 'leave': {
          this.removePeer(peerId);
          break;
        }
        default:
          break;
      }
    } catch (err) {
      this.callbacks.onError?.(
        err instanceof Error ? err : new Error('Peer signaling exchange failed.'),
      );
    }
  }

  private attachLocalTracksToExistingPeers(): void {
    if (!this.localStream) return;
    this.peers.forEach((pc) => {
      const existingKinds = new Set(pc.getSenders().map((s) => s.track?.kind));
      this.localStream?.getTracks().forEach((track) => {
        if (!existingKinds.has(track.kind) && this.localStream) {
          pc.addTrack(track, this.localStream);
        }
      });
    });
  }

  private stopStreamTracks(stream: MediaStream | null): void {
    stream?.getTracks().forEach((track) => track.stop());
  }

  private mapPeerState(state: RTCPeerConnectionState): ConnectionState {
    switch (state) {
      case 'connecting':
        return 'connecting';
      case 'connected':
        return 'connected';
      case 'disconnected':
        return 'reconnecting';
      case 'failed':
        return 'failed';
      case 'closed':
        return 'disconnected';
      default:
        return 'idle';
    }
  }
}
