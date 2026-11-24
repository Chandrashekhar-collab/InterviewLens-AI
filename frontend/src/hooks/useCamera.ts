import { useState, useEffect, useRef, useCallback } from 'react';
import {
  HardwareDeviceStatus,
  HardwareError,
} from '../types/hardware';
import {
  checkMediaDevicesSupport,
  mapMediaError,
} from '../services/hardware/hardwareUtils';

export interface UseCameraOptions {
  idealWidth?: number;
  idealHeight?: number;
  idealFrameRate?: number;
}

export function useCamera(options: UseCameraOptions = {}) {
  const {
    idealWidth = 640,
    idealHeight = 480,
    idealFrameRate = 24,
  } = options;

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<HardwareDeviceStatus>('idle');
  const [error, setError] = useState<HardwareError | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [activeResolution, setActiveResolution] = useState<{ width: number; height: number } | null>(null);

  // Mutable refs to track active stream, mount status, and async request sequence
  const streamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const activeRequestIdRef = useRef<number>(0);

  /**
   * Stops all active video tracks and releases the physical camera hardware.
   * Also cancels any in-flight camera request.
   */
  const stopCamera = useCallback(() => {
    // Invalidate any in-flight getUserMedia request
    activeRequestIdRef.current += 1;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
        streamRef.current?.removeTrack(track);
      });
      streamRef.current = null;
    }
    setStream(null);
    setStatus('idle');
    setActiveResolution(null);
  }, []);

  /**
   * User-triggered camera stream acquisition with race-condition prevention.
   * Strictly permission-bound and local only.
   */
  const startCamera = useCallback(
    async (deviceId?: string) => {
      // 1. Verify environment support
      const support = checkMediaDevicesSupport();
      if (!support.isSupported) {
        setStatus('unavailable');
        setError({
          name: 'NotSupportedError',
          code: 'UNSUPPORTED_BROWSER',
          message: support.reason || 'MediaDevices API is unsupported.',
          recoveryAction: 'Use a modern browser (Google Chrome, Microsoft Edge, or Mozilla Firefox).',
        });
        return;
      }

      // Stop existing stream before starting a new one
      stopCamera();

      // Allocate unique request ID for this acquisition attempt
      const requestId = activeRequestIdRef.current;

      setStatus('checking');
      setError(null);

      const targetDeviceId = deviceId || selectedDeviceId;

      const constraints: MediaStreamConstraints = {
        video: {
          width: { ideal: idealWidth },
          height: { ideal: idealHeight },
          frameRate: { ideal: idealFrameRate },
          ...(targetDeviceId ? { deviceId: { exact: targetDeviceId } } : {}),
        },
        audio: false,
      };

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);

        // RACE CONDITION CHECK:
        // If the component unmounted, or if the user clicked Stop / switched cameras while awaiting getUserMedia,
        // immediately dispose of the acquired tracks so the physical camera light turns off and stream is not orphaned.
        if (!isMountedRef.current || activeRequestIdRef.current !== requestId) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setStatus('active');

        // Extract active track settings
        const videoTrack = mediaStream.getVideoTracks()[0];
        if (videoTrack) {
          const settings = videoTrack.getSettings();
          if (settings.width && settings.height) {
            setActiveResolution({ width: settings.width, height: settings.height });
          }
          if (settings.deviceId) {
            setSelectedDeviceId(settings.deviceId);
          }

          // Handle physical device disconnection (e.g., unplugged webcam)
          videoTrack.onended = () => {
            stopCamera();
            if (isMountedRef.current) {
              setStatus('unavailable');
              setError({
                name: 'DeviceDisconnected',
                code: 'DEVICE_DISCONNECTED',
                message: 'The camera device was disconnected.',
                recoveryAction: 'Reconnect your webcam and re-test.',
              });
            }
          };
        }
      } catch (err) {
        // If request was cancelled while waiting, ignore the error
        if (!isMountedRef.current || activeRequestIdRef.current !== requestId) {
          return;
        }

        const mappedError = mapMediaError(err);
        setError(mappedError);
        setStatus(mappedError.code === 'PERMISSION_DENIED' ? 'denied' : 'error');
        stopCamera();
      }
    },
    [idealWidth, idealHeight, idealFrameRate, selectedDeviceId, stopCamera]
  );

  /**
   * Switch camera to a specific device ID
   */
  const changeCamera = useCallback(
    (newDeviceId: string) => {
      setSelectedDeviceId(newDeviceId);
      if (status === 'active' || status === 'checking') {
        startCamera(newDeviceId);
      }
    },
    [status, startCamera]
  );

  // Guaranteed cleanup on component unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  return {
    stream,
    status,
    error,
    selectedDeviceId,
    activeResolution,
    startCamera,
    stopCamera,
    changeCamera,
  };
}
