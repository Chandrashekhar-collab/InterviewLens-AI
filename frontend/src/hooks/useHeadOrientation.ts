import { useState, useEffect, useRef, useCallback, RefObject } from 'react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import {
  DEFAULT_HEAD_POSE_THRESHOLDS,
  FaceTrackingStatus,
  HeadDirectionCategory,
  HeadOrientationSessionSummary,
  HeadOrientationTelemetry,
  HeadPoseAngles,
  HeadPoseThresholds,
  TrackingReliabilityLevel,
} from '../types/headOrientation';
import type { HeadOrientationSample } from '../types/api';
import {
  classifyHeadDirection,
  createLocalFaceLandmarker,
  estimateAnglesFromLandmarks,
  estimateAnglesFromTransformationMatrix,
  extractGuidePoints,
} from '../services/vision/headPoseEngine';
import {
  closeOrientationAlertAudio,
  HeadOrientationAlertTracker,
  triggerOrientationAlert,
} from '../services/vision/orientationAlerts';

const INFERENCE_INTERVAL_MS = 135; // ~7.4 FPS staggered alongside gesture inference (~10 FPS)
const EMA_ALPHA = 0.35; // Exponential smoothing factor for jitter-free approximate degrees
const DEFAULT_TELEMETRY_SAMPLE_INTERVAL_MS = 250; // ~4 samples/sec
const MIN_TELEMETRY_SAMPLE_INTERVAL_MS = 100;
const MAX_TELEMETRY_BUFFER_CAPACITY = 5000;

export interface UseHeadOrientationOptions {
  videoRef: RefObject<HTMLVideoElement>;
  isCameraActive: boolean;
  enabled: boolean;
  isPaused?: boolean;
  includeOverlayPoints?: boolean;
  thresholds?: HeadPoseThresholds;
  collectTelemetrySamples?: boolean;
  telemetrySampleIntervalMs?: number;
  maxTelemetrySamples?: number;
}

function clampAngleDeg(value: number): number {
  return Math.max(-180, Math.min(180, value));
}

interface InternalHeadMetrics {
  wasEverEnabled: boolean;
  framesProcessed: number;
  framesWithFace: number;
  frontalDurationSec: number;
  nonFrontalDurationSec: number;
  yawSum: number;
  pitchSum: number;
  rollSum: number;
  interruptionCount: number;
  orientationChangeEvents: number;
  wasTracked: boolean;
  consecutiveMissingFrames: number;
  lastStableDirection: HeadDirectionCategory | null;
  candidateDirection: HeadDirectionCategory | null;
  candidateDirectionFrames: number;
  smoothedAngles: HeadPoseAngles | null;
  lastTrackedSampleMs: number | null;
}

function createEmptyHeadMetrics(): InternalHeadMetrics {
  return {
    wasEverEnabled: false,
    framesProcessed: 0,
    framesWithFace: 0,
    frontalDurationSec: 0,
    nonFrontalDurationSec: 0,
    yawSum: 0,
    pitchSum: 0,
    rollSum: 0,
    interruptionCount: 0,
    orientationChangeEvents: 0,
    wasTracked: false,
    consecutiveMissingFrames: 0,
    lastStableDirection: null,
    candidateDirection: null,
    candidateDirectionFrames: 0,
    smoothedAngles: null,
    lastTrackedSampleMs: null,
  };
}

function computeReliability(
  framesProcessed: number,
  framesWithFace: number,
  interruptionCount: number,
  minReliableFrames: number
): TrackingReliabilityLevel {
  if (framesWithFace < minReliableFrames || framesProcessed === 0) {
    return 'insufficient';
  }
  const coverage = (framesWithFace / framesProcessed) * 100;
  if (coverage >= 80 && interruptionCount <= 3) return 'high';
  if (coverage >= 50) return 'moderate';
  return 'low';
}

export function useHeadOrientation({
  videoRef,
  isCameraActive,
  enabled,
  isPaused = false,
  includeOverlayPoints = false,
  thresholds = DEFAULT_HEAD_POSE_THRESHOLDS,
  collectTelemetrySamples = false,
  telemetrySampleIntervalMs = DEFAULT_TELEMETRY_SAMPLE_INTERVAL_MS,
  maxTelemetrySamples = MAX_TELEMETRY_BUFFER_CAPACITY,
}: UseHeadOrientationOptions) {
  const [delegateUsed, setDelegateUsed] = useState<'GPU' | 'CPU' | null>(null);
  const [telemetry, setTelemetry] = useState<HeadOrientationTelemetry>({
    trackingStatus: 'standby',
    error: null,
    isPaused: false,
    multipleFacesDetected: false,
    faceCount: 0,
    direction: 'Tracking Unavailable',
    angles: null,
    framesProcessed: 0,
    framesWithFace: 0,
    trackingCoveragePercent: 0,
    frontalDurationSeconds: 0,
    nonFrontalDurationSeconds: 0,
    interruptionCount: 0,
    orientationChangeEvents: 0,
    reliability: 'insufficient',
    guidePoints: null,
  });

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const runIdRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastInferenceAtRef = useRef<number>(0);
  const lastTimestampMsRef = useRef<number>(0);
  const metricsRef = useRef<InternalHeadMetrics>(createEmptyHeadMetrics());
  const alertTrackerRef = useRef<HeadOrientationAlertTracker>(
    new HeadOrientationAlertTracker({
      debounceFrames: thresholds.orientationEventDebounceFrames,
    }),
  );
  alertTrackerRef.current.setDebounceFrames(thresholds.orientationEventDebounceFrames);
  const includeOverlayRef = useRef<boolean>(includeOverlayPoints);
  includeOverlayRef.current = includeOverlayPoints;

  const sampleBufferRef = useRef<HeadOrientationSample[]>([]);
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

  const getTelemetrySamples = useCallback((): HeadOrientationSample[] => {
    return sampleBufferRef.current.slice();
  }, []);

  const consumeTelemetrySamples = useCallback((): HeadOrientationSample[] => {
    const exported = sampleBufferRef.current;
    sampleBufferRef.current = [];
    lastBufferedSampleAtRef.current = 0;
    return exported;
  }, []);

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    metricsRef.current.lastTrackedSampleMs = null;
  }, []);

  const disposeLandmarker = useCallback(() => {
    stopLoop();
    alertTrackerRef.current.reset(false);
    closeOrientationAlertAudio();
    if (landmarkerRef.current) {
      try {
        landmarkerRef.current.close();
      } catch {
        // Ignored during teardown
      }
      landmarkerRef.current = null;
    }
    setDelegateUsed(null);
  }, [stopLoop]);

  const resetSessionMetrics = useCallback(() => {
    metricsRef.current = createEmptyHeadMetrics();
    alertTrackerRef.current.reset(true);
    clearTelemetrySamples();
    setTelemetry({
      trackingStatus: 'standby',
      error: null,
      isPaused: false,
      multipleFacesDetected: false,
      faceCount: 0,
      direction: 'Tracking Unavailable',
      angles: null,
      framesProcessed: 0,
      framesWithFace: 0,
      trackingCoveragePercent: 0,
      frontalDurationSeconds: 0,
      nonFrontalDurationSeconds: 0,
      interruptionCount: 0,
      orientationChangeEvents: 0,
      reliability: 'insufficient',
      guidePoints: null,
    });
  }, [clearTelemetrySamples]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      runIdRef.current += 1;
      disposeLandmarker();
      clearTelemetrySamples();
    };
  }, [disposeLandmarker, clearTelemetrySamples]);

  // Handle tab visibility changes to pause delta accumulation cleanly
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        metricsRef.current.lastTrackedSampleMs = null;
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    // If disabled or camera off, stop inference and release FaceLandmarker resources
    if (!enabled || !isCameraActive) {
      runIdRef.current += 1;
      disposeLandmarker();
      setTelemetry((prev) => ({
        ...prev,
        trackingStatus: 'standby',
        error: null,
        isPaused: false,
        multipleFacesDetected: false,
        faceCount: 0,
        direction: 'Tracking Unavailable',
        angles: null,
        guidePoints: null,
      }));
      return;
    }

    metricsRef.current.wasEverEnabled = true;

    // Paused state keeps the initialized landmarker warm but suspends RAF processing
    if (isPaused) {
      runIdRef.current += 1;
      stopLoop();
      alertTrackerRef.current.reset(false);
      setTelemetry((prev) => ({
        ...prev,
        trackingStatus: 'paused',
        isPaused: true,
        direction: 'Tracking Unavailable',
        guidePoints: null,
      }));
      return;
    }

    if (typeof WebAssembly === 'undefined') {
      const msg = 'WebAssembly is unavailable in this browser for local head-pose tracking.';
      setTelemetry((prev) => ({
        ...prev,
        trackingStatus: 'error',
        error: msg,
        isPaused: false,
      }));
      return;
    }

    const currentRunId = ++runIdRef.current;

    const startEngineAndLoop = async () => {
      try {
        if (!landmarkerRef.current) {
          setTelemetry((prev) => ({
            ...prev,
            trackingStatus: 'initializing',
            error: null,
            isPaused: false,
          }));

          const { landmarker, delegate } = await createLocalFaceLandmarker();

          if (!isMountedRef.current || runIdRef.current !== currentRunId) {
            try {
              landmarker.close();
            } catch {
              // Ignored
            }
            return;
          }

          landmarkerRef.current = landmarker;
          setDelegateUsed(delegate);
        }

        // Stagger initial timestamp by 65ms relative to gesture RAF ticks
        lastInferenceAtRef.current = performance.now() - (INFERENCE_INTERVAL_MS - 65);
        metricsRef.current.lastTrackedSampleMs = null;

        setTelemetry((prev) => ({
          ...prev,
          trackingStatus: 'detecting',
          error: null,
          isPaused: false,
        }));

        const processFrame = () => {
          if (!isMountedRef.current || runIdRef.current !== currentRunId) {
            return;
          }

          const video = videoRef.current;
          const landmarker = landmarkerRef.current;
          const now = performance.now();

          if (
            !document.hidden &&
            video &&
            landmarker &&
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
              const result = landmarker.detectForVideo(video, monotonicMs);
              const m = metricsRef.current;
              m.framesProcessed += 1;

              const faces = result.faceLandmarks || [];
              const matrices = result.facialTransformationMatrixes || [];
              const faceCount = faces.length;
              const multipleFaces = faceCount > 1;

              let rawAngles: HeadPoseAngles | null = null;
              if (faceCount > 0) {
                if (matrices.length > 0) {
                  rawAngles = estimateAnglesFromTransformationMatrix(matrices[0]);
                }
                if (!rawAngles) {
                  rawAngles = estimateAnglesFromLandmarks(faces[0]);
                }
              }

              let status: FaceTrackingStatus;
              let direction: HeadDirectionCategory = 'Tracking Unavailable';
              let activeAngles: HeadPoseAngles | null = null;

              if (faceCount > 0 && rawAngles) {
                m.framesWithFace += 1;
                m.consecutiveMissingFrames = 0;
                m.wasTracked = true;

                // Apply EMA smoothing for stable display and classification
                if (!m.smoothedAngles) {
                  m.smoothedAngles = rawAngles;
                } else {
                  m.smoothedAngles = {
                    yawDeg: Number(
                      (
                        EMA_ALPHA * rawAngles.yawDeg +
                        (1 - EMA_ALPHA) * m.smoothedAngles.yawDeg
                      ).toFixed(1)
                    ),
                    pitchDeg: Number(
                      (
                        EMA_ALPHA * rawAngles.pitchDeg +
                        (1 - EMA_ALPHA) * m.smoothedAngles.pitchDeg
                      ).toFixed(1)
                    ),
                    rollDeg: Number(
                      (
                        EMA_ALPHA * rawAngles.rollDeg +
                        (1 - EMA_ALPHA) * m.smoothedAngles.rollDeg
                      ).toFixed(1)
                    ),
                    source: rawAngles.source,
                  };
                }

                activeAngles = m.smoothedAngles;
                direction = classifyHeadDirection(activeAngles, thresholds);
                status = 'face_detected';

                const alertDirection = alertTrackerRef.current.evaluate(direction, now);
                if (alertDirection) {
                  triggerOrientationAlert(alertDirection);
                }

                m.yawSum += activeAngles.yawDeg;
                m.pitchSum += activeAngles.pitchDeg;
                m.rollSum += activeAngles.rollDeg;

                // Accumulate real elapsed duration in frontal vs non-frontal orientation
                if (m.lastTrackedSampleMs !== null) {
                  const dtSec = (now - m.lastTrackedSampleMs) / 1000;
                  if (dtSec > 0 && dtSec <= 1.0) {
                    if (direction === 'Facing Camera') {
                      m.frontalDurationSec += dtSec;
                    } else {
                      m.nonFrontalDurationSec += dtSec;
                    }
                  }
                }
                m.lastTrackedSampleMs = now;

                // Debounce sustained orientation-change events
                if (m.lastStableDirection === null) {
                  m.lastStableDirection = direction;
                  m.candidateDirection = null;
                  m.candidateDirectionFrames = 0;
                } else if (direction !== m.lastStableDirection) {
                  if (m.candidateDirection === direction) {
                    m.candidateDirectionFrames += 1;
                  } else {
                    m.candidateDirection = direction;
                    m.candidateDirectionFrames = 1;
                  }

                  if (
                    m.candidateDirectionFrames >=
                    thresholds.orientationEventDebounceFrames
                  ) {
                    m.orientationChangeEvents += 1;
                    m.lastStableDirection = direction;
                    m.candidateDirection = null;
                    m.candidateDirectionFrames = 0;
                  }
                } else {
                  m.candidateDirection = null;
                  m.candidateDirectionFrames = 0;
                }
              } else {
                m.consecutiveMissingFrames += 1;
                m.lastTrackedSampleMs = null;
                m.smoothedAngles = null;
                m.candidateDirection = null;
                m.candidateDirectionFrames = 0;
                alertTrackerRef.current.onTrackingLost();

                if (
                  m.wasTracked &&
                  m.consecutiveMissingFrames >= thresholds.interruptionDebounceFrames
                ) {
                  m.interruptionCount += 1;
                  m.wasTracked = false;
                }

                status =
                  m.framesWithFace > 0 &&
                  m.consecutiveMissingFrames >= thresholds.interruptionDebounceFrames
                    ? 'tracking_lost'
                    : 'detecting';
              }

              const coverage =
                m.framesProcessed > 0
                  ? Math.round((m.framesWithFace / m.framesProcessed) * 100)
                  : 0;
              const reliability = computeReliability(
                m.framesProcessed,
                m.framesWithFace,
                m.interruptionCount,
                thresholds.minReliableFrames
              );

              // Record bounded timestamped sample only when sample collection is explicitly enabled
              if (
                collectSamplesRef.current &&
                sampleBufferRef.current.length < maxSamplesRef.current &&
                (lastBufferedSampleAtRef.current === 0 ||
                  now - lastBufferedSampleAtRef.current >= sampleIntervalMsRef.current)
              ) {
                lastBufferedSampleAtRef.current = now;
                const sampleTimestampMs = Math.max(0, Math.trunc(monotonicMs));
                if (faceCount > 0 && activeAngles) {
                  sampleBufferRef.current.push({
                    timestamp_ms: sampleTimestampMs,
                    face_detected: true,
                    yaw_deg: clampAngleDeg(activeAngles.yawDeg),
                    pitch_deg: clampAngleDeg(activeAngles.pitchDeg),
                    roll_deg: clampAngleDeg(activeAngles.rollDeg),
                    confidence: null,
                  });
                } else {
                  sampleBufferRef.current.push({
                    timestamp_ms: sampleTimestampMs,
                    face_detected: false,
                    yaw_deg: null,
                    pitch_deg: null,
                    roll_deg: null,
                    confidence: null,
                  });
                }
              }

              setTelemetry({
                trackingStatus: status,
                error: null,
                isPaused: false,
                multipleFacesDetected: multipleFaces,
                faceCount,
                direction,
                angles: activeAngles,
                framesProcessed: m.framesProcessed,
                framesWithFace: m.framesWithFace,
                trackingCoveragePercent: coverage,
                frontalDurationSeconds: Number(m.frontalDurationSec.toFixed(1)),
                nonFrontalDurationSeconds: Number(m.nonFrontalDurationSec.toFixed(1)),
                interruptionCount: m.interruptionCount,
                orientationChangeEvents: m.orientationChangeEvents,
                reliability,
                guidePoints:
                  includeOverlayRef.current && faceCount > 0
                    ? extractGuidePoints(faces[0])
                    : null,
              });
            } catch (inferenceErr) {
              if (!isMountedRef.current || runIdRef.current !== currentRunId) return;
              const msg =
                inferenceErr instanceof Error
                  ? inferenceErr.message
                  : 'Head orientation inference encountered an error.';
              stopLoop();
              setTelemetry((prev) => ({
                ...prev,
                trackingStatus: 'error',
                error: msg,
                direction: 'Tracking Unavailable',
                guidePoints: null,
              }));
              return;
            }
          }

          rafIdRef.current = requestAnimationFrame(processFrame);
        };

        rafIdRef.current = requestAnimationFrame(processFrame);
      } catch (loadErr) {
        if (!isMountedRef.current || runIdRef.current !== currentRunId) return;
        const msg =
          loadErr instanceof Error
            ? `Face Landmarker model failed to load locally: ${loadErr.message}`
            : 'Unable to initialize the local Face Landmarker model.';
        setTelemetry((prev) => ({
          ...prev,
          trackingStatus: 'error',
          error: msg,
          direction: 'Tracking Unavailable',
          guidePoints: null,
        }));
      }
    };

    startEngineAndLoop();

    return () => {
      runIdRef.current += 1;
      stopLoop();
    };
  }, [enabled, isCameraActive, isPaused, videoRef, thresholds, stopLoop, disposeLandmarker]);

  const getSummary = useCallback((): HeadOrientationSessionSummary => {
    const m = metricsRef.current;
    if (!m.wasEverEnabled) {
      return {
        wasEnabled: false,
        sufficientData: false,
        framesProcessed: 0,
        framesWithFace: 0,
        trackingCoveragePercent: 0,
        trackedDurationSeconds: 0,
        frontalDurationSeconds: 0,
        nonFrontalDurationSeconds: 0,
        frontalPercentage: 0,
        avgYawDeg: null,
        avgPitchDeg: null,
        avgRollDeg: null,
        sustainedOrientationChanges: 0,
        trackingInterruptions: 0,
        reliability: 'insufficient',
        observations: ['Head orientation monitoring was not enabled during this session.'],
      };
    }

    const sufficientData = m.framesWithFace >= thresholds.minReliableFrames;
    const coverage =
      m.framesProcessed > 0
        ? Math.round((m.framesWithFace / m.framesProcessed) * 100)
        : 0;
    const frontalDurationSeconds = Math.round(m.frontalDurationSec);
    const nonFrontalDurationSeconds = Math.round(m.nonFrontalDurationSec);
    const trackedDurationSeconds = frontalDurationSeconds + nonFrontalDurationSeconds;
    const totalExact = m.frontalDurationSec + m.nonFrontalDurationSec;
    const frontalPercentage =
      totalExact > 0 ? Math.round((m.frontalDurationSec / totalExact) * 100) : 0;

    const reliability = computeReliability(
      m.framesProcessed,
      m.framesWithFace,
      m.interruptionCount,
      thresholds.minReliableFrames
    );

    if (!sufficientData) {
      return {
        wasEnabled: true,
        sufficientData: false,
        framesProcessed: m.framesProcessed,
        framesWithFace: m.framesWithFace,
        trackingCoveragePercent: coverage,
        trackedDurationSeconds,
        frontalDurationSeconds,
        nonFrontalDurationSeconds,
        frontalPercentage: 0,
        avgYawDeg: null,
        avgPitchDeg: null,
        avgRollDeg: null,
        sustainedOrientationChanges: m.orientationChangeEvents,
        trackingInterruptions: m.interruptionCount,
        reliability: 'insufficient',
        observations: [
          'Insufficient tracking data to generate reliable head orientation observations.',
        ],
      };
    }

    const avgYawDeg = Number((m.yawSum / m.framesWithFace).toFixed(1));
    const avgPitchDeg = Number((m.pitchSum / m.framesWithFace).toFixed(1));
    const avgRollDeg = Number((m.rollSum / m.framesWithFace).toFixed(1));

    const observations: string[] = [];

    if (frontalPercentage >= 70) {
      observations.push(
        `The estimated head orientation remained within the configured frontal range for ${frontalPercentage}% of successfully tracked time.`
      );
    } else if (frontalPercentage >= 40) {
      observations.push(
        `Head orientation remained within the configured frontal range for ${frontalPercentage}% of tracked time, with periodic turns or tilts outside the frontal window.`
      );
    } else {
      observations.push(
        `Head orientation was outside the configured frontal range for ${100 - frontalPercentage}% of tracked time. If your goal is to present toward the camera, positioning notes or slides closer to the webcam axis may help.`
      );
    }

    if (m.orientationChangeEvents >= 5) {
      observations.push(
        `Several sustained head-orientation changes (${m.orientationChangeEvents}) were observed. Review whether these shifts corresponded to slide reading or environmental layout.`
      );
    } else if (m.orientationChangeEvents > 0) {
      observations.push(
        `${m.orientationChangeEvents} sustained orientation change(s) were recorded across the monitored interval.`
      );
    }

    if (coverage < 60 || m.interruptionCount >= 3) {
      observations.push(
        `Tracking coverage was limited (${coverage}% across ${m.framesProcessed} frames, with ${m.interruptionCount} interruption(s)). Improving front lighting and centering your face in frame can improve stability.`
      );
    }

    return {
      wasEnabled: true,
      sufficientData: true,
      framesProcessed: m.framesProcessed,
      framesWithFace: m.framesWithFace,
      trackingCoveragePercent: coverage,
      trackedDurationSeconds,
      frontalDurationSeconds,
      nonFrontalDurationSeconds,
      frontalPercentage,
      avgYawDeg,
      avgPitchDeg,
      avgRollDeg,
      sustainedOrientationChanges: m.orientationChangeEvents,
      trackingInterruptions: m.interruptionCount,
      reliability,
      observations,
    };
  }, [thresholds.minReliableFrames]);

  return {
    telemetry,
    delegateUsed,
    getSummary,
    getTelemetrySamples,
    consumeTelemetrySamples,
    clearTelemetrySamples,
    resetSessionMetrics,
    disposeLandmarker,
  };
}
