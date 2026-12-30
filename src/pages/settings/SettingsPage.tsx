import {
  Camera,
  LogOut,
  Mic,
  Monitor,
  Moon,
  Shield,
  SlidersHorizontal,
  Sun,
  UserCheck,
  Video,
  VideoOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { SelectField } from '../../components/common/Input';
import { Switch } from '../../components/common/Switch';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useMediaDevices } from '../../hooks/useMediaDevices';
import { notificationService } from '../../services';
import type { ThemeMode } from '../../types';
import { cn } from '../../utils/cn';

type SettingsTab = 'general' | 'av' | 'privacy' | 'account';

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof SlidersHorizontal }> = [
  { id: 'general', label: 'General', icon: SlidersHorizontal },
  { id: 'av', label: 'Audio & Video', icon: Video },
  { id: 'privacy', label: 'Privacy', icon: Shield },
  { id: 'account', label: 'Account', icon: UserCheck },
];

export function SettingsPage() {
  useDocumentTitle('Settings');
  const navigate = useNavigate();
  const { user, preferences, updatePreferences, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { audioInputs, videoInputs, audioOutputs, refreshDevices } = useMediaDevices();

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [previewActive, setPreviewActive] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [testingMic, setTestingMic] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCameraPreview = () => {
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setPreviewActive(false);
  };

  const stopMicTest = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setTestingMic(false);
    setMicLevel(0);
  };

  useEffect(() => {
    return () => {
      stopCameraPreview();
      stopMicTest();
    };
  }, []);

  const toggleCameraPreview = async () => {
    if (previewActive) {
      stopCameraPreview();
      return;
    }
    try {
      setPreviewError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: preferences.defaultVideoInputId
          ? { deviceId: { exact: preferences.defaultVideoInputId } }
          : true,
        audio: false,
      });
      camStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setPreviewActive(true);
      await refreshDevices();
    } catch {
      setPreviewError(
        'Camera preview unavailable. Allow camera permissions in your browser settings or verify a webcam is connected.',
      );
    }
  };

  const toggleMicTest = async () => {
    if (testingMic) {
      stopMicTest();
      return;
    }
    try {
      setPreviewError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: preferences.defaultAudioInputId
          ? { deviceId: { exact: preferences.defaultAudioInputId } }
          : true,
        video: false,
      });
      micStreamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      setTestingMic(true);

      const sample = () => {
        analyser.getByteFrequencyData(buffer);
        const avg = buffer.reduce((sum, v) => sum + v, 0) / buffer.length;
        setMicLevel(Math.min(100, Math.round((avg / 140) * 100)));
        rafRef.current = requestAnimationFrame(sample);
      };
      sample();
      await refreshDevices();
    } catch {
      setPreviewError(
        'Microphone access was denied or no microphone device was detected.',
      );
    }
  };

  const handleThemeChange = (next: ThemeMode) => {
    setTheme(next);
    updatePreferences({ theme: next });
    notificationService.success('Theme updated', `Active appearance set to ${next}.`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Segmented horizontal settings tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium whitespace-nowrap transition-colors',
                active
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-text-secondary hover:bg-surface-secondary hover:text-text-primary',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* General tab */}
      {activeTab === 'general' && (
        <div className="space-y-6 rounded-2xl border border-border bg-surface p-6">
          <div className="space-y-3 border-b border-border pb-6">
            <h2 className="font-display text-base font-semibold text-text-primary">
              Theme preference
            </h2>
            <p className="text-sm text-text-secondary">
              Colors are powered centrally from <code className="font-mono text-xs">src/styles/theme.css</code>.
            </p>
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
              {(
                [
                  { id: 'light', label: 'Light', icon: Sun, desc: 'Bright slate workspace' },
                  { id: 'dark', label: 'Dark', icon: Moon, desc: 'Deep navy low-glare' },
                  { id: 'system', label: 'System', icon: Monitor, desc: 'Match OS appearance' },
                ] as const
              ).map((option) => {
                const Icon = option.icon;
                const selected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleThemeChange(option.id)}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors',
                      selected
                        ? 'border-primary bg-primary-soft'
                        : 'border-border bg-surface hover:bg-surface-secondary',
                    )}
                  >
                    <Icon
                      className={cn('h-5 w-5', selected ? 'text-primary' : 'text-text-secondary')}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold text-text-primary">{option.label}</p>
                      <p className="text-xs text-text-secondary">{option.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-w-sm border-b border-border pb-6">
            <SelectField
              label="Language"
              value={preferences.language}
              onChange={(e) => {
                updatePreferences({ language: e.target.value });
                notificationService.info('Language preference saved');
              }}
              options={[
                { value: 'en-US', label: 'English (United States)' },
                { value: 'en-GB', label: 'English (United Kingdom)' },
              ]}
            />
          </div>

          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-text-primary">
              Notifications
            </h3>
            <Switch
              label="Meeting reminders"
              description="Show an in-app reminder 10 minutes before scheduled calls."
              checked={preferences.meetingReminders}
              onChange={(val) => updatePreferences({ meetingReminders: val })}
            />
            <Switch
              label="Desktop notifications"
              description="Prompt browser notifications when participants join waiting room."
              checked={preferences.desktopNotifications}
              onChange={(val) => updatePreferences({ desktopNotifications: val })}
            />
            <Switch
              label="Chat sound alerts"
              description="Play a subtle cue when new meeting chat messages arrive."
              checked={preferences.chatSoundAlerts}
              onChange={(val) => updatePreferences({ chatSoundAlerts: val })}
            />
          </div>
        </div>
      )}

      {/* Audio & Video tab */}
      {activeTab === 'av' && (
        <div className="grid grid-cols-1 gap-6 rounded-2xl border border-border bg-surface p-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <SelectField
              label="Default microphone"
              value={preferences.defaultAudioInputId}
              onChange={(e) => updatePreferences({ defaultAudioInputId: e.target.value })}
              options={[
                { value: '', label: 'System default microphone' },
                ...audioInputs.map((d) => ({ value: d.deviceId, label: d.label })),
              ]}
            />
            <SelectField
              label="Default camera"
              value={preferences.defaultVideoInputId}
              onChange={(e) => updatePreferences({ defaultVideoInputId: e.target.value })}
              options={[
                { value: '', label: 'System default camera' },
                ...videoInputs.map((d) => ({ value: d.deviceId, label: d.label })),
              ]}
            />
            <SelectField
              label="Speaker output"
              value={preferences.defaultAudioOutputId}
              onChange={(e) => updatePreferences({ defaultAudioOutputId: e.target.value })}
              options={[
                { value: '', label: 'System default speaker' },
                ...audioOutputs.map((d) => ({ value: d.deviceId, label: d.label })),
              ]}
            />

            <div className="space-y-2 rounded-xl border border-border bg-surface-secondary/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-text-primary">
                  <Mic className="h-4 w-4 text-primary" aria-hidden="true" />
                  Microphone test
                </span>
                <Button size="sm" variant="secondary" onClick={() => void toggleMicTest()}>
                  {testingMic ? 'Stop test' : 'Test mic'}
                </Button>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-tertiary">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-75"
                  style={{ width: `${micLevel}%` }}
                />
              </div>
              <p className="text-xs text-text-muted">
                {testingMic
                  ? 'Speak normally to verify input level responds.'
                  : 'Click "Test mic" to sample your active microphone using the browser Web Audio API.'}
              </p>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-6">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium text-text-primary">
                <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
                Camera preview
              </span>
              <Button size="sm" variant="secondary" onClick={() => void toggleCameraPreview()}>
                {previewActive ? 'Stop camera' : 'Start preview'}
              </Button>
            </div>
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-meeting-border bg-meeting-bg">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={cn(
                  'h-full w-full -scale-x-100 object-cover',
                  !previewActive && 'hidden',
                )}
              />
              {!previewActive && (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-meeting-text-muted">
                  <VideoOff className="h-8 w-8" aria-hidden="true" />
                  <p className="text-sm font-medium text-meeting-text">Camera preview off</p>
                  <p className="text-xs">Start preview to check lighting and framing.</p>
                </div>
              )}
            </div>
            {previewError && (
              <p className="text-xs font-medium text-danger">{previewError}</p>
            )}
          </div>
        </div>
      )}

      {/* Privacy tab */}
      {activeTab === 'privacy' && (
        <div className="space-y-6 rounded-2xl border border-border bg-surface p-6">
          <div className="max-w-sm border-b border-border pb-6">
            <SelectField
              label="Profile visibility"
              value={preferences.profileVisibility}
              onChange={(e) =>
                updatePreferences({
                  profileVisibility: e.target.value as 'organization' | 'contacts' | 'private',
                })
              }
              options={[
                { value: 'organization', label: 'NoRush Forge workspace members' },
                { value: 'contacts', label: 'Meeting participants only' },
                { value: 'private', label: 'Private (display name only)' },
              ]}
            />
          </div>

          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-text-primary">
              Meeting privacy defaults
            </h3>
            <Switch
              label="Mute microphone by default when joining"
              description="Automatically start in-room audio muted in the pre-join screen."
              checked={preferences.defaultMicMuted}
              onChange={(val) => updatePreferences({ defaultMicMuted: val })}
            />
            <Switch
              label="Turn camera off by default when joining"
              description="Require explicit toggle before transmitting your video stream."
              checked={preferences.defaultCameraOff}
              onChange={(val) => updatePreferences({ defaultCameraOff: val })}
            />
            <Switch
              label="Enable waiting room on new meetings"
              description="Require host approval before external guests enter rooms."
              checked={preferences.requireWaitingRoomByDefault}
              onChange={(val) => updatePreferences({ requireWaitingRoomByDefault: val })}
            />
          </div>
        </div>
      )}

      {/* Account tab */}
      {activeTab === 'account' && (
        <div className="space-y-6 rounded-2xl border border-border bg-surface p-6">
          <div className="grid grid-cols-1 gap-4 border-b border-border pb-6 sm:grid-cols-2">
            <div>
              <p className="text-xs text-text-muted">Account holder</p>
              <p className="mt-1 text-sm font-medium text-text-primary">{user?.fullName}</p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Email</p>
              <p className="mt-1 text-sm font-medium text-text-primary">{user?.email}</p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Organization</p>
              <p className="mt-1 text-sm font-medium text-text-primary">{user?.organization}</p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Authentication provider</p>
              <p className="mt-1 text-sm font-medium text-text-primary">
                Local mock mode (Supabase Auth planned)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <Button variant="secondary" onClick={() => navigate('/profile')}>
              Manage profile &amp; password
            </Button>
            <Button
              variant="danger"
              leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void handleLogout()}
            >
              Log out
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
