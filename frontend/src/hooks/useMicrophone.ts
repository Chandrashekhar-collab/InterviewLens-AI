import { useState, useEffect, useRef, useCallback } from 'react';
import {
  HardwareDeviceStatus,
  HardwareError,
} from '../types/hardware';
import {
  checkMediaDevicesSupport,
  mapMediaError,
} from '../services/hardware/hardwareUtils';

export function useMicrophone() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<HardwareDeviceStatus>('idle');
  const [error, setError] = useState<HardwareError | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [audioLevel, setAudioLevel] = useState<number>(0);

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const activeRequestIdRef = useRef<number>(0);

  /**
   * Stops active microphone tracks and tears down the Web Audio API context.
   * Cancels in-flight requests.
   */
  const stopMicrophone = useCallback(() => {
    activeRequestIdRef.current += 1;

    // 1. Cancel metering animation frame
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    // 2. Disconnect audio nodes
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // Ignored
      }
      sourceRef.current = null;
    }

    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Ignored
      }
      analyserRef.current = null;
    }

    // 3. Close AudioContext
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    // 4. Stop all physical audio tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
        streamRef.current?.removeTrack(track);
      });
      streamRef.current = null;
    }

    setStream(null);
    setStatus('idle');
    setAudioLevel(0);
  }, []);

  /**
   * Initializes the real-time audio volume level meter using Web Audio API.
   * Audio node connects ONLY to analyser (never to audioContext.destination) to prevent acoustic feedback.
   */
  const startAudioMeter = useCallback((mediaStream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioContext = new AudioCtx();
      audioContextRef.current = audioContext;

      // Resume if suspended by browser autoplay policy
      if (audioContext.state === 'suspended') {
        audioContext.resume().catch(() => {});
      }

      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.5;
      analyserRef.current = analyser;

      const source = audioContext.createMediaStreamSource(mediaStream);
      sourceRef.current = source;
      source.connect(analyser); // Intentionally NOT connecting to audioContext.destination

      const bufferLength = analyser.fftSize;
      const dataArray = new Uint8Array(bufferLength);

      let lastUpdate = 0;
      const sampleIntervalMs = 50; // Throttled to ~20Hz for low-overhead performance

      const calculateVolume = (timestamp: number) => {
        if (!analyserRef.current || !isMountedRef.current) return;

        if (timestamp - lastUpdate >= sampleIntervalMs) {
          lastUpdate = timestamp;
          analyserRef.current.getByteTimeDomainData(dataArray);

          let sumSquares = 0;
          for (let i = 0; i < bufferLength; i++) {
            const normalized = (dataArray[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
          const rms = Math.sqrt(sumSquares / bufferLength);
          const normalizedLevel = Math.min(100, Math.round(rms * 300));
          setAudioLevel(normalizedLevel);
        }

        animationFrameRef.current = requestAnimationFrame(calculateVolume);
      };

      animationFrameRef.current = requestAnimationFrame(calculateVolume);
    } catch {
      setAudioLevel(0);
    }
  }, []);

  /**
   * User-triggered microphone stream acquisition with race-condition prevention.
   */
  const startMicrophone = useCallback(
    async (deviceId?: string) => {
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

      stopMicrophone();

      const requestId = activeRequestIdRef.current;
      setStatus('checking');
      setError(null);

      const targetDeviceId = deviceId || selectedDeviceId;

      const constraints: MediaStreamConstraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(targetDeviceId ? { deviceId: { exact: targetDeviceId } } : {}),
        },
        video: false,
      };

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);

        // RACE CONDITION CHECK:
        // If unmounted or cancelled while awaiting, immediately stop tracks to avoid leaking hardware
        if (!isMountedRef.current || activeRequestIdRef.current !== requestId) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setStatus('active');

        const audioTrack = mediaStream.getAudioTracks()[0];
        if (audioTrack) {
          const settings = audioTrack.getSettings();
          if (settings.deviceId) {
            setSelectedDeviceId(settings.deviceId);
          }

          audioTrack.onended = () => {
            stopMicrophone();
            if (isMountedRef.current) {
              setStatus('unavailable');
              setError({
                name: 'DeviceDisconnected',
                code: 'DEVICE_DISCONNECTED',
                message: 'The microphone device was disconnected.',
                recoveryAction: 'Reconnect your microphone and re-test.',
              });
            }
          };
        }

        // Initialize real-time meter
        startAudioMeter(mediaStream);
      } catch (err) {
        if (!isMountedRef.current || activeRequestIdRef.current !== requestId) {
          return;
        }

        const mappedError = mapMediaError(err);
        setError(mappedError);
        setStatus(mappedError.code === 'PERMISSION_DENIED' ? 'denied' : 'error');
        stopMicrophone();
      }
    },
    [selectedDeviceId, startAudioMeter, stopMicrophone]
  );

  /**
   * Switch microphone to a specific device ID
   */
  const changeMicrophone = useCallback(
    (newDeviceId: string) => {
      setSelectedDeviceId(newDeviceId);
      if (status === 'active' || status === 'checking') {
        startMicrophone(newDeviceId);
      }
    },
    [status, startMicrophone]
  );

  // Guaranteed cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopMicrophone();
    };
  }, [stopMicrophone]);

  return {
    stream,
    status,
    error,
    audioLevel,
    selectedDeviceId,
    startMicrophone,
    stopMicrophone,
    changeMicrophone,
  };
}
