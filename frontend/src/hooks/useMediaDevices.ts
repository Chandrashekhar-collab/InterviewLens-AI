import { useState, useEffect, useCallback } from 'react';
import {
  HardwareDeviceOption,
  HardwarePermissionStatus,
} from '../types/hardware';
import {
  checkMediaDevicesSupport,
  queryPermissionState,
  sanitizeDeviceLabel,
} from '../services/hardware/hardwareUtils';

export function useMediaDevices() {
  const [videoDevices, setVideoDevices] = useState<HardwareDeviceOption[]>([]);
  const [audioDevices, setAudioDevices] = useState<HardwareDeviceOption[]>([]);
  const [cameraPermission, setCameraPermission] = useState<HardwarePermissionStatus>('unknown');
  const [micPermission, setMicPermission] = useState<HardwarePermissionStatus>('unknown');
  const [supportInfo, setSupportInfo] = useState(() => checkMediaDevicesSupport());

  const refreshDevices = useCallback(async () => {
    const support = checkMediaDevicesSupport();
    setSupportInfo(support);

    if (!support.isSupported) {
      setVideoDevices([]);
      setAudioDevices([]);
      return;
    }

    try {
      // Query initial permission states where supported
      const [camState, micState] = await Promise.all([
        queryPermissionState('camera'),
        queryPermissionState('microphone'),
      ]);
      setCameraPermission(camState);
      setMicPermission(micState);

      // Enumerate available hardware
      const devices = await navigator.mediaDevices.enumerateDevices();

      const videoList: HardwareDeviceOption[] = [];
      const audioList: HardwareDeviceOption[] = [];

      let videoIndex = 0;
      let audioIndex = 0;

      for (const d of devices) {
        if (d.kind === 'videoinput') {
          videoList.push({
            deviceId: d.deviceId,
            label: sanitizeDeviceLabel(d, videoIndex, 'Camera'),
            groupId: d.groupId,
          });
          videoIndex++;
        } else if (d.kind === 'audioinput') {
          audioList.push({
            deviceId: d.deviceId,
            label: sanitizeDeviceLabel(d, audioIndex, 'Microphone'),
            groupId: d.groupId,
          });
          audioIndex++;
        }
      }

      setVideoDevices(videoList);
      setAudioDevices(audioList);
    } catch {
      // Enumerate fallback in case of security restriction
      setVideoDevices([]);
      setAudioDevices([]);
    }
  }, []);

  // Initial enumeration & devicechange event listener
  useEffect(() => {
    refreshDevices();

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.addEventListener === 'function'
    ) {
      const handleDeviceChange = () => {
        refreshDevices();
      };

      navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
      };
    }
  }, [refreshDevices]);

  return {
    supportInfo,
    videoDevices,
    audioDevices,
    cameraPermission,
    micPermission,
    refreshDevices,
  };
}
