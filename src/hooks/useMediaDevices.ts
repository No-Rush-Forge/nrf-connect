import { useCallback, useEffect, useState } from 'react';
import { WebRTCManager } from '../services';
import type { MediaDeviceOption } from '../types';

export type PermissionStateLabel = 'prompt' | 'granted' | 'denied' | 'unavailable';

interface UseMediaDevicesResult {
  audioInputs: MediaDeviceOption[];
  videoInputs: MediaDeviceOption[];
  audioOutputs: MediaDeviceOption[];
  cameraPermission: PermissionStateLabel;
  micPermission: PermissionStateLabel;
  refreshDevices: () => Promise<void>;
  error: string | null;
}

export function useMediaDevices(): UseMediaDevicesResult {
  const [devices, setDevices] = useState<MediaDeviceOption[]>([]);
  const [cameraPermission, setCameraPermission] = useState<PermissionStateLabel>('prompt');
  const [micPermission, setMicPermission] = useState<PermissionStateLabel>('prompt');
  const [error, setError] = useState<string | null>(null);

  const refreshDevices = useCallback(async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
        setCameraPermission('unavailable');
        setMicPermission('unavailable');
        setError('Media devices API is unavailable in this browser context.');
        return;
      }

      const list = await WebRTCManager.listDevices();
      setDevices(list);
      setError(null);

      if (navigator.permissions?.query) {
        try {
          const camStatus = await navigator.permissions.query({
            name: 'camera' as PermissionName,
          });
          setCameraPermission(camStatus.state);
        } catch {
          // Permissions query may not support camera in all browsers.
        }
        try {
          const micStatus = await navigator.permissions.query({
            name: 'microphone' as PermissionName,
          });
          setMicPermission(micStatus.state);
        } catch {
          // Permissions query may not support microphone in all browsers.
        }
      }
    } catch {
      setError('Unable to enumerate connected audio and video devices.');
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', refreshDevices);
      };
    }
    return undefined;
  }, [refreshDevices]);

  return {
    audioInputs: devices.filter((d) => d.kind === 'audioinput'),
    videoInputs: devices.filter((d) => d.kind === 'videoinput'),
    audioOutputs: devices.filter((d) => d.kind === 'audiooutput'),
    cameraPermission,
    micPermission,
    refreshDevices,
    error,
  };
}
