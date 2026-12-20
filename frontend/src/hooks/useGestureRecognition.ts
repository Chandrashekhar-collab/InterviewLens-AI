import { useState, useEffect, useRef, useCallback, RefObject } from 'react';
import type { GestureRecognizer } from '@mediapipe/tasks-vision';
import {
  DetectedHandState,
  GestureEngineStatus,
  GestureLabel,
  GestureMovementLevel,
  GestureSessionSummary,
  GestureTelemetrySnapshot,
} from '../types/gesture';
import type { GestureObservationSample } from '../types/api';
import { createLocalGestureRecognizer } from '../services/vision/gestureEngine';

const SUPPORTED_GESTURES: ReadonlySet<string> = new Set<GestureLabel>([
  'None',
  'Closed_Fist',
  'Open_Palm',
  'Pointing_Up',
  'Thumb_Down',
  'Thumb_Up',
  'Victory',
  'ILoveYou',
]);

const INFERENCE_INTERVAL_MS = 100; // ~10 FPS for low CPU/GPU overhead on 8GB laptops
const CONFIDENCE_THRESHOLD = 0.55;
const DEFAULT_TELEMETRY_SAMPLE_INTERVAL_MS = 250; // ~4 samples/sec
const MIN_TELEMETRY_SAMPLE_INTERVAL_MS = 100;
const MAX_TELEMETRY_BUFFER_CAPACITY = 5000;
const MOVEMENT_DETECTION_SPEED_THRESHOLD = 0.08;

export interface UseGestureRecognitionOptions {
  videoRef: RefObject<HTMLVideoElement>;
  isCameraActive: boolean;
  enabled: boolean;
  collectTelemetrySamples?: boolean;
  telemetrySampleIntervalMs?: number;
  maxTelemetrySamples?: number;
}

interface InternalMetrics {
  framesProcessed: number;
  framesWithHands: number;
  peakHandsCount: number;
  gestureCounts: Record<string, number>;
  movementSpeedSum: number;
  movementSamples: number;
  interruptionCount: number;
  wasVisible: boolean;
  consecutiveInvisibleFrames: number;
  prevCenter: { x: number; y: number } | null;
  prevTimestampMs: number | null;
}

function createEmptyMetrics(): InternalMetrics {
  return {
    framesProcessed: 0,
    framesWithHands: 0,
    peakHandsCount: 0,
    gestureCounts: {},
    movementSpeedSum: 0,
    movementSamples: 0,
    interruptionCount: 0,
    wasVisible: false,
    consecutiveInvisibleFrames: 0,
    prevCenter: null,
    prevTimestampMs: null,
  };
}

function classifyMovementLevel(samples: number, avgSpeed: number): GestureMovementLevel {
  if (samples < 6) return 'not_measured';
  if (avgSpeed < 0.08) return 'minimal';
  if (avgSpeed <= 0.32) return 'moderate';
  return 'frequent';
}

export function useGestureRecognition({
  videoRef,
  isCameraActive,
  enabled,
  collectTelemetrySamples = false,
  telemetrySampleIntervalMs = DEFAULT_TELEMETRY_SAMPLE_INTERVAL_MS,
  maxTelemetrySamples = MAX_TELEMETRY_BUFFER_CAPACITY,
}: UseGestureRecognitionOptions) {
  const [engineStatus, setEngineStatus] = useState<GestureEngineStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<GestureTelemetrySnapshot>({
    engineStatus: 'idle',
    error: null,
    inferenceActive: false,
    framesProcessed: 0,
    handsDetectedCount: 0,
    hands: [],
    primaryGesture: null,
    primaryConfidence: 0,
    visibilityRatioPercent: 0,
    movementLevel: 'not_measured',
    interruptionCount: 0,
  });

  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const runIdRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastInferenceAtRef = useRef<number>(0);
  const lastTimestampMsRef = useRef<number>(0);
  const metricsRef = useRef<InternalMetrics>(createEmptyMetrics());

  const sampleBufferRef = useRef<GestureObservationSample[]>([]);
  const lastBufferedSampleAtRef = useRef<number>(0);
  const collectSamplesRef = useRef<boolean>(collectTelemetrySamples);
  collectSamplesRef.current = collectTelemetrySamples;
  const sampleIntervalMsRef = useRef<number>(
    Math.max(MIN_TELEMETRY_SAMPLE_INTERVAL_MS, Math.trunc(telemetrySampleIntervalMs)),
  );
  sampleIntervalMsRef.current = Math.max(
    MIN_TELEMETRY_SAMPLE_INTERVAL_MS,
    Math.trunc(telemetrySampleIntervalMs),
  );
  const maxSamplesRef = useRef<number>(
    Math.max(1, Math.min(MAX_TELEMETRY_BUFFER_CAPACITY, Math.trunc(maxTelemetrySamples))),
  );
  maxSamplesRef.current = Math.max(
    1,
    Math.min(MAX_TELEMETRY_BUFFER_CAPACITY, Math.trunc(maxTelemetrySamples)),
  );

  const clearTelemetrySamples = useCallback(() => {
    sampleBufferRef.current = [];
    lastBufferedSampleAtRef.current = 0;
  }, []);

  const getTelemetrySamples = useCallback((): GestureObservationSample[] => {
    return sampleBufferRef.current.slice();
  }, []);

  const consumeTelemetrySamples = useCallback((): GestureObservationSample[] => {
    const exported = sampleBufferRef.current;
    sampleBufferRef.current = [];
    lastBufferedSampleAtRef.current = 0;
    return exported;
  }, []);

  const stopInferenceLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const disposeRecognizer = useCallback(() => {
    stopInferenceLoop();
    if (recognizerRef.current) {
      try {
        recognizerRef.current.close();
      } catch {
        // Ignored on teardown
      }
      recognizerRef.current = null;
    }
  }, [stopInferenceLoop]);

  const resetSessionMetrics = useCallback(() => {
    metricsRef.current = createEmptyMetrics();
    clearTelemetrySamples();
    setTelemetry((prev) => ({
      ...prev,
      inferenceActive: false,
      framesProcessed: 0,
      handsDetectedCount: 0,
      hands: [],
      primaryGesture: null,
      primaryConfidence: 0,
      visibilityRatioPercent: 0,
      movementLevel: 'not_measured',
      interruptionCount: 0,
    }));
  }, [clearTelemetrySamples]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      runIdRef.current += 1;
      disposeRecognizer();
      clearTelemetrySamples();
    };
  }, [disposeRecognizer, clearTelemetrySamples]);

  // Initialize model & run real inference loop only when camera is active AND user enabled gesture monitoring
  useEffect(() => {
    if (!enabled || !isCameraActive) {
      runIdRef.current += 1;
      stopInferenceLoop();
      setEngineStatus('idle');
      setError(null);
      setTelemetry((prev) => ({
        ...prev,
        engineStatus: 'idle',
        error: null,
        inferenceActive: false,
        handsDetectedCount: 0,
        hands: [],
        primaryGesture: null,
        primaryConfidence: 0,
      }));
      return;
    }

    if (typeof WebAssembly === 'undefined') {
      setEngineStatus('unsupported');
      const msg = 'WebAssembly is required for local gesture recognition but is unavailable.';
      setError(msg);
      setTelemetry((prev) => ({
        ...prev,
        engineStatus: 'unsupported',
        error: msg,
        inferenceActive: false,
      }));
      return;
    }

    const currentRunId = ++runIdRef.current;

    const startEngineAndLoop = async () => {
      try {
        if (!recognizerRef.current) {
          setEngineStatus('loading_model');
          setError(null);
          setTelemetry((prev) => ({
            ...prev,
            engineStatus: 'loading_model',
            error: null,
          }));

          const loadedRecognizer = await createLocalGestureRecognizer();

          if (!isMountedRef.current || runIdRef.current !== currentRunId) {
            try {
              loadedRecognizer.close();
            } catch {
              // Ignored
            }
            return;
          }

          recognizerRef.current = loadedRecognizer;
        }

        setEngineStatus('active');
        setError(null);

        const processFrame = () => {
          if (!isMountedRef.current || runIdRef.current !== currentRunId) {
            return;
          }

          const video = videoRef.current;
          const recognizer = recognizerRef.current;
          const now = performance.now();

          if (
            !document.hidden &&
            video &&
            recognizer &&
            video.readyState >= 2 &&
            video.videoWidth > 0 &&
            video.videoHeight > 0 &&
            now - lastInferenceAtRef.current >= INFERENCE_INTERVAL_MS &&
            video.currentTime !== lastVideoTimeRef.current
          ) {
            lastInferenceAtRef.current = now;
            lastVideoTimeRef.current = video.currentTime;

            const monotonicMs = Math.max(
              lastTimestampMsRef.current + 1,
              Math.floor(now)
            );
            lastTimestampMsRef.current = monotonicMs;

            try {
              const result = recognizer.recognizeForVideo(video, monotonicMs);
              const m = metricsRef.current;
              m.framesProcessed += 1;

              const landmarksList = result.landmarks || [];
              const gesturesList = result.gestures || [];
              const handednessList = result.handedness || [];
              const handsCount = landmarksList.length;

              const detectedHands: DetectedHandState[] = [];

              for (let i = 0; i < handsCount; i++) {
                const rawHandedness = handednessList[i]?.[0]?.categoryName;
                const handedness: 'Left' | 'Right' | 'Unknown' =
                  rawHandedness === 'Left' || rawHandedness === 'Right'
                    ? rawHandedness
                    : 'Unknown';

                const topGesture = gesturesList[i]?.[0];
                const rawName = topGesture?.categoryName || 'None';
                const score = topGesture?.score ?? 0;

                const gesture: GestureLabel =
                  SUPPORTED_GESTURES.has(rawName) && score >= CONFIDENCE_THRESHOLD
                    ? (rawName as GestureLabel)
                    : 'None';

                detectedHands.push({
                  handedness,
                  gesture,
                  confidence: score,
                  landmarks: landmarksList[i].map((pt) => ({
                    x: pt.x,
                    y: pt.y,
                    z: pt.z,
                  })),
                });
              }

              // Update visibility & interruption metrics
              let frameMovementDetected = false;
              if (handsCount > 0) {
                m.framesWithHands += 1;
                m.peakHandsCount = Math.max(m.peakHandsCount, handsCount);
                m.wasVisible = true;
                m.consecutiveInvisibleFrames = 0;

                // Track primary hand movement magnitude (wrist landmark 0 + middle MCP landmark 9)
                const primaryLandmarks = detectedHands[0].landmarks;
                if (primaryLandmarks.length >= 10) {
                  const center = {
                    x: (primaryLandmarks[0].x + primaryLandmarks[9].x) / 2,
                    y: (primaryLandmarks[0].y + primaryLandmarks[9].y) / 2,
                  };
                  if (m.prevCenter && m.prevTimestampMs !== null) {
                    const dtSec = Math.max(0.05, (monotonicMs - m.prevTimestampMs) / 1000);
                    if (dtSec <= 1.0) {
                      const dist = Math.hypot(
                        center.x - m.prevCenter.x,
                        center.y - m.prevCenter.y
                      );
                      const speed = dist / dtSec;
                      m.movementSpeedSum += speed;
                      m.movementSamples += 1;
                      if (speed >= MOVEMENT_DETECTION_SPEED_THRESHOLD) {
                        frameMovementDetected = true;
                      }
                    }
                  }
                  m.prevCenter = center;
                  m.prevTimestampMs = monotonicMs;
                }

                // Count confident gestures
                for (const hand of detectedHands) {
                  m.gestureCounts[hand.gesture] =
                    (m.gestureCounts[hand.gesture] || 0) + 1;
                }
              } else {
                m.consecutiveInvisibleFrames += 1;
                m.prevCenter = null;
                m.prevTimestampMs = null;
                if (m.wasVisible && m.consecutiveInvisibleFrames >= 3) {
                  m.interruptionCount += 1;
                  m.wasVisible = false;
                }
              }

              const confidentHand = detectedHands.find((h) => h.gesture !== 'None');
              const avgSpeed =
                m.movementSamples > 0 ? m.movementSpeedSum / m.movementSamples : 0;
              const movementLevel = classifyMovementLevel(m.movementSamples, avgSpeed);
              const visibilityRatioPercent =
                m.framesProcessed > 0
                  ? Math.round((m.framesWithHands / m.framesProcessed) * 100)
                  : 0;

              // Record bounded timestamped sample only when sample collection is explicitly enabled
              if (
                collectSamplesRef.current &&
                sampleBufferRef.current.length < maxSamplesRef.current &&
                (lastBufferedSampleAtRef.current === 0 ||
                  now - lastBufferedSampleAtRef.current >= sampleIntervalMsRef.current)
              ) {
                lastBufferedSampleAtRef.current = now;
                const clampedHandsCount = Math.min(2, Math.max(0, Math.trunc(handsCount)));
                sampleBufferRef.current.push({
                  timestamp_ms: Math.max(0, Math.trunc(monotonicMs)),
                  visible_hands_count: clampedHandsCount,
                  recognized_gesture: confidentHand ? confidentHand.gesture : null,
                  confidence: confidentHand
                    ? Number(Math.min(1, Math.max(0, confidentHand.confidence)).toFixed(4))
                    : null,
                  movement_detected: frameMovementDetected,
                });
              }

              setTelemetry({
                engineStatus: 'active',
                error: null,
                inferenceActive: true,
                framesProcessed: m.framesProcessed,
                handsDetectedCount: handsCount,
                hands: detectedHands,
                primaryGesture: confidentHand ? confidentHand.gesture : null,
                primaryConfidence: confidentHand ? confidentHand.confidence : 0,
                visibilityRatioPercent,
                movementLevel,
                interruptionCount: m.interruptionCount,
              });
            } catch (inferenceErr) {
              if (!isMountedRef.current || runIdRef.current !== currentRunId) return;
              const message =
                inferenceErr instanceof Error
                  ? inferenceErr.message
                  : 'Frame inference encountered an unexpected error.';
              setEngineStatus('error');
              setError(message);
              setTelemetry((prev) => ({
                ...prev,
                engineStatus: 'error',
                error: message,
                inferenceActive: false,
              }));
              stopInferenceLoop();
              return;
            }
          }

          rafIdRef.current = requestAnimationFrame(processFrame);
        };

        rafIdRef.current = requestAnimationFrame(processFrame);
      } catch (loadErr) {
        if (!isMountedRef.current || runIdRef.current !== currentRunId) return;
        const message =
          loadErr instanceof Error
            ? `Gesture model failed to load locally: ${loadErr.message}`
            : 'Unable to load the local gesture recognition model.';
        setEngineStatus('error');
        setError(message);
        setTelemetry((prev) => ({
          ...prev,
          engineStatus: 'error',
          error: message,
          inferenceActive: false,
        }));
      }
    };

    startEngineAndLoop();

    return () => {
      runIdRef.current += 1;
      stopInferenceLoop();
    };
  }, [enabled, isCameraActive, videoRef, stopInferenceLoop]);

  const getSummary = useCallback((): GestureSessionSummary | undefined => {
    const m = metricsRef.current;
    if (m.framesProcessed === 0) {
      return undefined;
    }

    const handVisibilityPercent = Math.round(
      (m.framesWithHands / m.framesProcessed) * 100
    );
    const avgMovementMagnitude =
      m.movementSamples > 0
        ? Number((m.movementSpeedSum / m.movementSamples).toFixed(3))
        : 0;
    const movementLevel = classifyMovementLevel(
      m.movementSamples,
      avgMovementMagnitude
    );

    const educationalNotes: string[] = [];

    if (handVisibilityPercent < 15) {
      educationalNotes.push(
        `Hands were visible in ${handVisibilityPercent}% of analyzed frames. Framing your camera slightly wider allows open-palm and illustrative gestures to remain visible if desired.`
      );
    } else if (handVisibilityPercent >= 15 && handVisibilityPercent <= 75) {
      educationalNotes.push(
        `Hands appeared in ${handVisibilityPercent}% of analyzed frames, indicating periodic natural visibility within the webcam frame.`
      );
    } else {
      educationalNotes.push(
        `Hands remained visible in ${handVisibilityPercent}% of analyzed frames across the monitored window.`
      );
    }

    if (movementLevel === 'minimal') {
      educationalNotes.push(
        'Measured hand displacement was minimal across visible frames, reflecting a steady posture.'
      );
    } else if (movementLevel === 'moderate') {
      educationalNotes.push(
        'Measured hand displacement was moderate across visible frames, typical of paced verbal emphasis.'
      );
    } else if (movementLevel === 'frequent') {
      educationalNotes.push(
        'Measured hand displacement was frequent across visible frames; if unintentional, check whether camera distance or desk posture amplifies motion.'
      );
    }

    if (m.interruptionCount > 0) {
      educationalNotes.push(
        `Hand tracking was interrupted ${m.interruptionCount} time(s) when hands moved outside the camera frame.`
      );
    }

    return {
      wasActive: true,
      framesProcessed: m.framesProcessed,
      framesWithHands: m.framesWithHands,
      handVisibilityPercent,
      peakHandsCount: m.peakHandsCount,
      gestureCounts: { ...m.gestureCounts },
      movementLevel,
      avgMovementMagnitude,
      interruptionCount: m.interruptionCount,
      educationalNotes,
    };
  }, []);

  return {
    engineStatus,
    error,
    telemetry,
    getSummary,
    getTelemetrySamples,
    consumeTelemetrySamples,
    clearTelemetrySamples,
    resetSessionMetrics,
    disposeRecognizer,
  };
}
