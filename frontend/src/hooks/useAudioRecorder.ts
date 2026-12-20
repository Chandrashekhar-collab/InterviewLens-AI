import { useCallback, useEffect, useRef, useState } from 'react';
import { checkMediaDevicesSupport, mapMediaError } from '../services/hardware/hardwareUtils';
import type { HardwareError } from '../types/hardware';

export const MAX_AUDIO_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB backend limit
export const MAX_RECORDING_DURATION_SECONDS = 600; // ~10 minutes safety cap

export type AudioRecorderStatus =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'converting'
  | 'unsupported'
  | 'error';

export interface RecordedAudioResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  wasConvertedToWav: boolean;
}

export interface UseAudioRecorderOptions {
  maxDurationSeconds?: number;
  maxSizeBytes?: number;
  preferWavConversion?: boolean;
  onRecordingAutoStopped?: (result: RecordedAudioResult, reason: 'max_duration' | 'max_size' | 'device_ended') => void;
  onError?: (error: HardwareError) => void;
}

const MIME_TYPE_CANDIDATES: Array<{ mimeType: string; ext: 'webm' | 'm4a' | 'wav' }> = [
  { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
  { mimeType: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/mp4', ext: 'm4a' },
  { mimeType: 'audio/wav', ext: 'wav' },
];

function detectPreferredMimeType(): { mimeType: string; ext: 'webm' | 'm4a' | 'wav' } | null {
  if (typeof MediaRecorder === 'undefined') {
    return null;
  }
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: '', ext: 'webm' };
  }
  for (const candidate of MIME_TYPE_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function resolveExtensionFromMime(mimeType: string, fallback: 'webm' | 'm4a' | 'wav'): 'webm' | 'm4a' | 'wav' {
  const lower = mimeType.toLowerCase();
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) return 'm4a';
  if (lower.includes('webm')) return 'webm';
  return fallback;
}

function encodePcm16MonoWav(samples: Float32Array, sampleRate: number): Blob {
  const bytesPerSample = 2;
  const blockAlign = bytesPerSample;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Linear PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

async function convertBlobTo16kMonoWav(sourceBlob: Blob): Promise<Blob> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!AudioCtx || !OfflineCtx) {
    throw new Error('Web Audio API resampling is unavailable.');
  }

  const audioCtx = new AudioCtx();
  try {
    const rawBuffer = await sourceBlob.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(rawBuffer.slice(0));
    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineCtx(1, frameCount, targetRate);

    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);

    const rendered = await offline.startRendering();
    const monoSamples = rendered.getChannelData(0);
    return encodePcm16MonoWav(monoSamples, targetRate);
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

export function useAudioRecorder(options: UseAudioRecorderOptions = {}) {
  const {
    maxDurationSeconds = MAX_RECORDING_DURATION_SECONDS,
    maxSizeBytes = MAX_AUDIO_UPLOAD_BYTES,
    preferWavConversion = true,
    onRecordingAutoStopped,
    onError,
  } = options;

  const isSupportedBrowser =
    typeof window !== 'undefined' &&
    checkMediaDevicesSupport().isSupported &&
    typeof MediaRecorder !== 'undefined';

  const [status, setStatus] = useState<AudioRecorderStatus>(() =>
    isSupportedBrowser ? 'idle' : 'unsupported',
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [approxSizeBytes, setApproxSizeBytes] = useState(0);
  const [error, setError] = useState<HardwareError | null>(null);

  const isMountedRef = useRef(true);
  const activeRequestIdRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const totalBytesRef = useRef(0);
  const timerIntervalRef = useRef<number | null>(null);
  const startPerfMsRef = useRef<number>(0);
  const chosenFormatRef = useRef<{ mimeType: string; ext: 'webm' | 'm4a' | 'wav' }>({
    mimeType: 'audio/webm',
    ext: 'webm',
  });
  const pendingStopReasonRef = useRef<'manual' | 'max_duration' | 'max_size' | 'device_ended'>('manual');
  const stopPromiseResolveRef = useRef<((result: RecordedAudioResult | null) => void) | null>(null);
  const isCancellingRef = useRef(false);

  const autoStopCallbackRef = useRef(onRecordingAutoStopped);
  autoStopCallbackRef.current = onRecordingAutoStopped;
  const errorCallbackRef = useRef(onError);
  errorCallbackRef.current = onError;

  const stopTimer = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  const stopStreamTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      streamRef.current = null;
    }
  }, []);

  const cleanupHardware = useCallback(() => {
    stopTimer();
    const rec = recorderRef.current;
    if (rec) {
      rec.ondataavailable = null;
      rec.onerror = null;
      rec.onstop = null;
      if (rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // Ignore stop errors during cleanup
        }
      }
      recorderRef.current = null;
    }
    stopStreamTracks();
  }, [stopTimer, stopStreamTracks]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeRequestIdRef.current += 1;
      isCancellingRef.current = true;
      cleanupHardware();
      chunksRef.current = [];
      if (stopPromiseResolveRef.current) {
        stopPromiseResolveRef.current(null);
        stopPromiseResolveRef.current = null;
      }
    };
  }, [cleanupHardware]);

  const cancelRecording = useCallback(() => {
    activeRequestIdRef.current += 1;
    isCancellingRef.current = true;
    cleanupHardware();
    chunksRef.current = [];
    totalBytesRef.current = 0;

    if (stopPromiseResolveRef.current) {
      stopPromiseResolveRef.current(null);
      stopPromiseResolveRef.current = null;
    }

    if (isMountedRef.current) {
      setElapsedSeconds(0);
      setApproxSizeBytes(0);
      setError(null);
      setStatus(isSupportedBrowser ? 'idle' : 'unsupported');
    }
  }, [cleanupHardware, isSupportedBrowser]);

  const startRecording = useCallback(
    async (deviceId?: string): Promise<boolean> => {
      const support = checkMediaDevicesSupport();
      if (!support.isSupported || typeof MediaRecorder === 'undefined') {
        const unsupportedErr: HardwareError = {
          name: 'NotSupportedError',
          code: 'UNSUPPORTED_BROWSER',
          message:
            typeof MediaRecorder === 'undefined'
              ? 'Audio recording (MediaRecorder API) is not supported in this browser.'
              : support.reason || 'MediaDevices API is unsupported.',
          recoveryAction:
            'Use a recent Chromium, Edge, or Firefox browser on HTTPS/localhost, or submit typed/dictated answers.',
        };
        if (isMountedRef.current) {
          setStatus('unsupported');
          setError(unsupportedErr);
        }
        errorCallbackRef.current?.(unsupportedErr);
        return false;
      }

      const preferred = detectPreferredMimeType();
      if (!preferred) {
        const unsupportedErr: HardwareError = {
          name: 'NotSupportedError',
          code: 'UNSUPPORTED_BROWSER',
          message: 'No compatible browser audio recording codec was found.',
          recoveryAction: 'Type or dictate your response manually.',
        };
        if (isMountedRef.current) {
          setStatus('unsupported');
          setError(unsupportedErr);
        }
        errorCallbackRef.current?.(unsupportedErr);
        return false;
      }

      cleanupHardware();
      isCancellingRef.current = false;
      chunksRef.current = [];
      totalBytesRef.current = 0;
      pendingStopReasonRef.current = 'manual';

      const reqId = ++activeRequestIdRef.current;
      if (isMountedRef.current) {
        setError(null);
        setElapsedSeconds(0);
        setApproxSizeBytes(0);
        setStatus('requesting');
      }

      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      };

      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: false,
        });

        if (!isMountedRef.current || activeRequestIdRef.current !== reqId || isCancellingRef.current) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return false;
        }

        const recorder = preferred.mimeType
          ? new MediaRecorder(mediaStream, { mimeType: preferred.mimeType })
          : new MediaRecorder(mediaStream);

        const resolvedMime = recorder.mimeType || preferred.mimeType || 'audio/webm';
        chosenFormatRef.current = {
          mimeType: resolvedMime,
          ext: resolveExtensionFromMime(resolvedMime, preferred.ext),
        };

        streamRef.current = mediaStream;
        recorderRef.current = recorder;

        recorder.ondataavailable = (event: BlobEvent) => {
          if (isCancellingRef.current || !event.data || event.data.size === 0) return;
          chunksRef.current.push(event.data);
          totalBytesRef.current += event.data.size;

          if (isMountedRef.current) {
            setApproxSizeBytes(totalBytesRef.current);
          }

          // Stop gracefully just before exceeding the backend 25 MB limit
          const safetyCap = Math.max(1024 * 1024, maxSizeBytes - 512 * 1024);
          if (totalBytesRef.current >= safetyCap && recorder.state === 'recording') {
            pendingStopReasonRef.current = 'max_size';
            try {
              recorder.stop();
            } catch {
              // Ignored
            }
          }
        };

        recorder.onerror = () => {
          stopTimer();
          stopStreamTracks();
          recorderRef.current = null;
          const recErr: HardwareError = {
            name: 'MediaRecorderError',
            code: 'UNKNOWN_ERROR',
            message: 'Audio recording stopped unexpectedly due to a browser capture error.',
            recoveryAction: 'Check microphone connectivity and try recording again.',
          };
          if (stopPromiseResolveRef.current) {
            stopPromiseResolveRef.current(null);
            stopPromiseResolveRef.current = null;
          }
          if (isMountedRef.current) {
            setStatus('error');
            setError(recErr);
          }
          errorCallbackRef.current?.(recErr);
        };

        recorder.onstop = () => {
          stopTimer();
          stopStreamTracks();
          recorderRef.current = null;

          if (isCancellingRef.current || !isMountedRef.current) {
            chunksRef.current = [];
            if (stopPromiseResolveRef.current) {
              stopPromiseResolveRef.current(null);
              stopPromiseResolveRef.current = null;
            }
            return;
          }

          const durationSec = Math.max(
            1,
            Math.round((performance.now() - startPerfMsRef.current) / 1000),
          );
          const rawChunks = chunksRef.current;
          chunksRef.current = [];
          const rawBlob = new Blob(rawChunks, {
            type: chosenFormatRef.current.mimeType || 'audio/webm',
          });
          const stopReason = pendingStopReasonRef.current;

          void (async () => {
            if (rawBlob.size < 12) {
              const emptyErr: HardwareError = {
                name: 'EmptyRecordingError',
                code: 'UNKNOWN_ERROR',
                message: 'Recorded audio is empty or too short to process.',
                recoveryAction: 'Hold the recording for at least 1–2 seconds while speaking.',
              };
              if (isMountedRef.current) {
                setStatus('error');
                setError(emptyErr);
              }
              if (stopPromiseResolveRef.current) {
                stopPromiseResolveRef.current(null);
                stopPromiseResolveRef.current = null;
              }
              return;
            }

            if (isMountedRef.current) {
              setStatus('converting');
            }

            let finalBlob = rawBlob;
            let finalExt = chosenFormatRef.current.ext;
            let finalMime = chosenFormatRef.current.mimeType || rawBlob.type || 'audio/webm';
            let wasConvertedToWav = false;

            if (preferWavConversion && finalExt !== 'wav') {
              try {
                const wavBlob = await convertBlobTo16kMonoWav(rawBlob);
                if (wavBlob.size >= 44 && wavBlob.size <= maxSizeBytes) {
                  finalBlob = wavBlob;
                  finalExt = 'wav';
                  finalMime = 'audio/wav';
                  wasConvertedToWav = true;
                }
              } catch {
                // Keep native WebM/M4A fallback cleanly if client WAV resampling fails
              }
            }

            if (!isMountedRef.current || isCancellingRef.current) {
              if (stopPromiseResolveRef.current) {
                stopPromiseResolveRef.current(null);
                stopPromiseResolveRef.current = null;
              }
              return;
            }

            const result: RecordedAudioResult = {
              blob: finalBlob,
              fileName: `answer-recording.${finalExt}`,
              mimeType: finalMime,
              sizeBytes: finalBlob.size,
              durationSeconds: durationSec,
              wasConvertedToWav,
            };

            setStatus('idle');
            setElapsedSeconds(durationSec);
            setApproxSizeBytes(finalBlob.size);

            if (stopPromiseResolveRef.current) {
              stopPromiseResolveRef.current(result);
              stopPromiseResolveRef.current = null;
            } else if (stopReason !== 'manual') {
              autoStopCallbackRef.current?.(result, stopReason);
            }
          })();
        };

        const track = mediaStream.getAudioTracks()[0];
        if (track) {
          track.onended = () => {
            if (recorderRef.current && recorderRef.current.state === 'recording') {
              pendingStopReasonRef.current = 'device_ended';
              try {
                recorderRef.current.stop();
              } catch {
                // Ignored
              }
            }
          };
        }

        startPerfMsRef.current = performance.now();
        recorder.start(500);

        timerIntervalRef.current = window.setInterval(() => {
          if (!isMountedRef.current) return;
          const secs = Math.floor((performance.now() - startPerfMsRef.current) / 1000);
          setElapsedSeconds(secs);
          if (secs >= maxDurationSeconds && recorderRef.current?.state === 'recording') {
            pendingStopReasonRef.current = 'max_duration';
            try {
              recorderRef.current.stop();
            } catch {
              // Ignored
            }
          }
        }, 250);

        if (isMountedRef.current) {
          setStatus('recording');
        }
        return true;
      } catch (err) {
        if (!isMountedRef.current || activeRequestIdRef.current !== reqId) {
          return false;
        }
        cleanupHardware();
        const mapped = mapMediaError(err);
        setError(mapped);
        setStatus('error');
        errorCallbackRef.current?.(mapped);
        return false;
      }
    },
    [
      cleanupHardware,
      maxDurationSeconds,
      maxSizeBytes,
      preferWavConversion,
      stopStreamTracks,
      stopTimer,
    ],
  );

  const stopRecording = useCallback((): Promise<RecordedAudioResult | null> => {
    const rec = recorderRef.current;
    if (!rec || rec.state === 'inactive') {
      return Promise.resolve(null);
    }
    pendingStopReasonRef.current = 'manual';
    return new Promise((resolve) => {
      stopPromiseResolveRef.current = resolve;
      try {
        rec.stop();
      } catch {
        stopPromiseResolveRef.current = null;
        resolve(null);
      }
    });
  }, []);

  return {
    isSupported: isSupportedBrowser,
    status,
    elapsedSeconds,
    approxSizeBytes,
    error,
    maxDurationSeconds,
    maxSizeBytes,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
