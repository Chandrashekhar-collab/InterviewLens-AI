import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Pause,
  Play,
  StopCircle,
  ChevronLeft,
  ChevronRight,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Presentation,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Badge,
  Modal,
  Alert,
  AudioLevelBars,
} from '../../components/common';
import {
  completePresentation,
  submitPresentationGestures,
  submitPresentationHeadOrientation,
  toNormalizedApiError,
  updatePresentationSlideProgress,
} from '../../services/api';
import type {
  GestureObservationSample,
  HeadOrientationSample,
  SessionUuid,
} from '../../types/api';
import {
  PresentationConfig,
  PresentationSessionSummary,
} from '../../types/session';
import { useCamera } from '../../hooks/useCamera';
import { useMicrophone } from '../../hooks/useMicrophone';
import { useStudioTimer } from '../../hooks/useStudioTimer';
import { useGestureRecognition } from '../../hooks/useGestureRecognition';
import { useHeadOrientation } from '../../hooks/useHeadOrientation';
import {
  HandLandmarkOverlay,
  GestureMonitorPanel,
  FaceLandmarkOverlay,
  HeadOrientationMonitorPanel,
} from '../vision';

export interface PresentationStudioProps {
  config: PresentationConfig;
  presentationId?: SessionUuid;
  isLiveMode?: boolean;
  onComplete: (summary: PresentationSessionSummary) => void;
  onCancel: () => void;
}

interface PendingFinalizeState {
  summary: PresentationSessionSummary;
  headSamples: HeadOrientationSample[];
  gestureSamples: GestureObservationSample[];
  headSubmitted: boolean;
  gestureSubmitted: boolean;
  slidesFlushed: boolean;
}

export function PresentationStudio({
  config,
  presentationId,
  isLiveMode = false,
  onComplete,
  onCancel,
}: PresentationStudioProps) {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [visitedSlides, setVisitedSlides] = useState<Set<number>>(new Set([0]));
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [headPoseEnabled, setHeadPoseEnabled] = useState(false);
  const [headPosePaused, setHeadPosePaused] = useState(false);
  const [faceOverlayVisible, setFaceOverlayVisible] = useState(true);
  const [slideSyncError, setSlideSyncError] = useState<string | null>(null);
  const [isRetryingSlideSync, setIsRetryingSlideSync] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [telemetryWarnings, setTelemetryWarnings] = useState<string[]>([]);
  const [preservedSummary, setPreservedSummary] = useState<PresentationSessionSummary | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const isMountedRef = useRef<boolean>(true);
  const slideQueueRef = useRef<number[]>([]);
  const inflightSlideFlushRef = useRef<Promise<void> | null>(null);
  const lastQueuedSlideRef = useRef<number>(0);
  const failedSlidesRef = useRef<Set<number>>(new Set());
  const currentSlideRef = useRef<number>(0);
  currentSlideRef.current = currentSlideIndex;
  const pendingFinalizeRef = useRef<PendingFinalizeState | null>(null);

  // Target duration in seconds
  const targetSeconds = config.targetDurationMinutes * 60;

  // Rehearsal timer
  const timer = useStudioTimer({ initialSeconds: 0, countDown: false });

  // Opt-in Hardware Hooks
  const camera = useCamera({ idealWidth: 640, idealHeight: 480, idealFrameRate: 24 });
  const microphone = useMicrophone();
  const gesture = useGestureRecognition({
    videoRef,
    isCameraActive: camera.status === 'active' && Boolean(camera.stream),
    enabled: gestureEnabled,
    collectTelemetrySamples: isLiveMode,
  });
  const headPose = useHeadOrientation({
    videoRef,
    isCameraActive: camera.status === 'active' && Boolean(camera.stream),
    enabled: headPoseEnabled,
    isPaused: headPosePaused,
    includeOverlayPoints: faceOverlayVisible,
    collectTelemetrySamples: isLiveMode,
  });

  const flushSlideQueue = useCallback(async () => {
    if (!isLiveMode || !presentationId) {
      return;
    }
    if (inflightSlideFlushRef.current) {
      await inflightSlideFlushRef.current;
      return;
    }

    const flushPromise = (async () => {
      while (slideQueueRef.current.length > 0 && isMountedRef.current) {
        const nextIndex = slideQueueRef.current.shift();
        if (nextIndex === undefined) continue;

        try {
          await updatePresentationSlideProgress(presentationId, { slide_index: nextIndex });
          failedSlidesRef.current.delete(nextIndex);
          if (isMountedRef.current && failedSlidesRef.current.size === 0) {
            setSlideSyncError(null);
          }
        } catch (error) {
          failedSlidesRef.current.add(nextIndex);
          if (isMountedRef.current) {
            const normalized = toNormalizedApiError(error);
            setSlideSyncError(
              `Slide ${nextIndex + 1} sync failed (${normalized.message}). You can retry or continue rehearsing.`,
            );
          }
        }
      }
    })();

    inflightSlideFlushRef.current = flushPromise;
    try {
      await flushPromise;
    } finally {
      if (inflightSlideFlushRef.current === flushPromise) {
        inflightSlideFlushRef.current = null;
      }
    }
  }, [isLiveMode, presentationId]);

  const navigateToSlide = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= config.slides.length || nextIndex === currentSlideRef.current) {
        return;
      }

      setCurrentSlideIndex(nextIndex);
      setVisitedSlides((prev) => new Set(prev).add(nextIndex));

      if (isLiveMode && presentationId) {
        if (lastQueuedSlideRef.current !== nextIndex) {
          slideQueueRef.current.push(nextIndex);
          lastQueuedSlideRef.current = nextIndex;
          void flushSlideQueue();
        }
      }
    },
    [config.slides.length, isLiveMode, presentationId, flushSlideQueue],
  );

  const retryFailedSlides = useCallback(async () => {
    if (!isLiveMode || !presentationId) return;
    setIsRetryingSlideSync(true);
    try {
      if (inflightSlideFlushRef.current) {
        await inflightSlideFlushRef.current;
      }
      if (failedSlidesRef.current.size === 0 && slideQueueRef.current.length === 0) {
        return;
      }
      const pendingSet = new Set<number>(failedSlidesRef.current);
      for (const idx of pendingSet) {
        if (!slideQueueRef.current.includes(idx)) {
          slideQueueRef.current.push(idx);
        }
      }
      if (slideQueueRef.current[slideQueueRef.current.length - 1] !== currentSlideRef.current) {
        slideQueueRef.current.push(currentSlideRef.current);
      }
      lastQueuedSlideRef.current = currentSlideRef.current;
      await flushSlideQueue();
    } finally {
      if (isMountedRef.current) {
        setIsRetryingSlideSync(false);
      }
    }
  }, [isLiveMode, presentationId, flushSlideQueue]);

  // Start timer on mount
  useEffect(() => {
    isMountedRef.current = true;
    timer.start();
    return () => {
      isMountedRef.current = false;
      timer.stop();
      camera.stopCamera();
      microphone.stopMicrophone();
      gesture.clearTelemetrySamples();
      headPose.clearTelemetrySamples();
      gesture.disposeRecognizer();
      headPose.disposeLandmarker();
    };
  }, []);

  // Synchronize local preview video element
  useEffect(() => {
    if (videoRef.current) {
      if (camera.stream) {
        videoRef.current.srcObject = camera.stream;
      } else {
        videoRef.current.srcObject = null;
      }
    }
  }, [camera.stream]);

  const currentSlide = config.slides[currentSlideIndex] || config.slides[0];

  const handleNextSlide = () => {
    if (currentSlideIndex < config.slides.length - 1) {
      navigateToSlide(currentSlideIndex + 1);
    }
  };

  const handlePrevSlide = () => {
    if (currentSlideIndex > 0) {
      navigateToSlide(currentSlideIndex - 1);
    }
  };

  const handleCancelSession = () => {
    timer.stop();
    camera.stopCamera();
    microphone.stopMicrophone();
    gesture.clearTelemetrySamples();
    headPose.clearTelemetrySamples();
    gesture.disposeRecognizer();
    headPose.disposeLandmarker();
    onCancel();
  };

  const attemptBackendFinalize = useCallback(async () => {
    const pending = pendingFinalizeRef.current;
    if (!pending || !presentationId) return;

    setIsFinalizing(true);
    setCompletionError(null);
    const warnings: string[] = [];

    if (!pending.slidesFlushed) {
      await retryFailedSlides();
      if (failedSlidesRef.current.size > 0) {
        warnings.push(
          `${failedSlidesRef.current.size} slide transition(s) could not be synced before completion.`,
        );
      } else {
        pending.slidesFlushed = true;
      }
    }

    if (!pending.headSubmitted && pending.headSamples.length > 0) {
      try {
        await submitPresentationHeadOrientation(presentationId, {
          source: 'mediapipe_face_landmarker',
          samples: pending.headSamples,
        });
        pending.headSubmitted = true;
      } catch (error) {
        const normalized = toNormalizedApiError(error);
        warnings.push(`Head-orientation telemetry was not persisted: ${normalized.message}`);
      }
    }

    if (!pending.gestureSubmitted && pending.gestureSamples.length > 0) {
      try {
        await submitPresentationGestures(presentationId, {
          source: 'mediapipe_hands',
          samples: pending.gestureSamples,
        });
        pending.gestureSubmitted = true;
      } catch (error) {
        const normalized = toNormalizedApiError(error);
        warnings.push(`Gesture telemetry was not persisted: ${normalized.message}`);
      }
    }

    try {
      const report = await completePresentation(presentationId);
      const finalSummary: PresentationSessionSummary = {
        ...pending.summary,
        backendReport: report,
        backendSyncWarnings: warnings.length > 0 ? warnings : undefined,
      };
      pendingFinalizeRef.current = null;
      if (isMountedRef.current) {
        setIsFinalizing(false);
        setExitModalOpen(false);
      }
      onComplete(finalSummary);
    } catch (error) {
      const normalized = toNormalizedApiError(error);
      if (isMountedRef.current) {
        setTelemetryWarnings(warnings);
        setCompletionError(normalized.message);
        setIsFinalizing(false);
      }
    }
  }, [presentationId, retryFailedSlides, onComplete]);

  const finalizeSession = () => {
    if (pendingFinalizeRef.current) {
      void attemptBackendFinalize();
      return;
    }

    timer.stop();
    camera.stopCamera();
    microphone.stopMicrophone();
    const gestureSummary = gesture.getSummary();
    const headOrientationSummary = headPose.getSummary();
    const headSamples = isLiveMode ? headPose.consumeTelemetrySamples() : [];
    const gestureSamples = isLiveMode ? gesture.consumeTelemetrySamples() : [];
    gesture.disposeRecognizer();
    headPose.disposeLandmarker();

    const elapsed = timer.seconds;
    const variance = elapsed - targetSeconds;

    const baseSummary: PresentationSessionSummary = {
      title: config.title,
      targetDurationSeconds: targetSeconds,
      actualDurationSeconds: elapsed,
      varianceSeconds: variance,
      completedSlides: visitedSlides.size,
      totalSlides: config.slides.length,
      gestureSummary,
      headOrientationSummary,
      completedAt: new Date().toISOString(),
      liveMode: isLiveMode,
      presentationId,
    };

    if (!isLiveMode || !presentationId) {
      setExitModalOpen(false);
      onComplete(baseSummary);
      return;
    }

    pendingFinalizeRef.current = {
      summary: baseSummary,
      headSamples,
      gestureSamples,
      headSubmitted: false,
      gestureSubmitted: false,
      slidesFlushed: false,
    };
    setPreservedSummary(baseSummary);
    void attemptBackendFinalize();
  };

  const handleUsePreservedLocalSummary = () => {
    if (!preservedSummary) return;
    const warnings = [...telemetryWarnings];
    if (completionError) {
      warnings.push(
        `Backend presentation completion failed (${completionError}); displaying preserved local rehearsal metrics.`,
      );
    }
    pendingFinalizeRef.current = null;
    setExitModalOpen(false);
    onComplete({
      ...preservedSummary,
      backendSyncWarnings: warnings.length > 0 ? warnings : undefined,
    });
  };

  // Pacing calculations
  const progressPercent = Math.min(100, Math.round((timer.seconds / targetSeconds) * 100));
  const isOvertime = timer.seconds > targetSeconds;
  const isWarning = !isOvertime && timer.seconds >= targetSeconds * 0.75;

  const timerColor = isOvertime
    ? 'text-[#DC2626]'
    : isWarning
    ? 'text-[#D97706]'
    : 'text-accent-dark';

  const barColor = isOvertime
    ? 'bg-[#DC2626]'
    : isWarning
    ? 'bg-[#D97706]'
    : 'bg-accent';

  const handleCloseExitModal = useCallback(() => {
    if (!isFinalizing && !preservedSummary) {
      setExitModalOpen(false);
    }
  }, [isFinalizing, preservedSummary]);

  return (
    <div className="space-y-6 animate-fade-up max-w-6xl mx-auto">
      {/* Studio Top Control Bar */}
      <div className="rounded-xl bg-canvas border border-line shadow-card p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start min-w-0">
          <Badge variant="default" size="md" className="tabular-nums shrink-0">
            Slide {currentSlideIndex + 1} of {config.slides.length}
          </Badge>
          {isLiveMode && (
            <Badge variant="success" size="sm" hasDot className="shrink-0">
              Live Sync Active
            </Badge>
          )}
          <span className="text-xs text-ink font-semibold truncate max-w-[200px] sm:max-w-xs">
            {config.title}
          </span>
        </div>

        {/* Center Session Controls */}
        <div className="flex items-center gap-2">
          {timer.isPaused ? (
            <Button
              variant="outline"
              size="sm"
              onClick={timer.resume}
              disabled={Boolean(preservedSummary)}
              leftIcon={<Play className="w-3.5 h-3.5 text-accent" />}
            >
              Resume Rehearsal
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={timer.pause}
              disabled={Boolean(preservedSummary)}
              leftIcon={<Pause className="w-3.5 h-3.5 text-[#D97706]" />}
            >
              Pause
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExitModalOpen(true)}
            className="text-[#B91C1C] hover:text-[#991B1B] hover:bg-[#FEF2F2]"
            leftIcon={<StopCircle className="w-3.5 h-3.5" />}
          >
            End Rehearsal
          </Button>
        </div>
      </div>

      {slideSyncError && (
        <Alert
          variant="warning"
          title="Slide progress synchronization warning"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span>{slideSyncError}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void retryFailedSlides()}
              isLoading={isRetryingSlideSync}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              className="shrink-0"
            >
              Retry Slide Sync
            </Button>
          </div>
        </Alert>
      )}

      {/* Main Studio Dual-Panel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Slide Notes & Talking Points (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="h-full flex flex-col justify-between">
            <div>
              <CardHeader className="pb-3 border-b border-line">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-accent-dark flex items-center gap-1.5">
                    <Presentation className="w-3.5 h-3.5 text-accent" />
                    Presenter Slide Outline
                  </span>
                  <span className="text-xs text-ink-secondary tabular-nums">
                    Slide {currentSlideIndex + 1} of {config.slides.length}
                  </span>
                </div>
                <CardTitle
                  key={`title-${currentSlideIndex}`}
                  className="text-lg text-ink mt-2 animate-slide-fade"
                >
                  {currentSlide.title}
                </CardTitle>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-ink-secondary uppercase tracking-wider">
                    Talking Points &amp; Notes
                  </span>
                  <div
                    key={`notes-${currentSlideIndex}`}
                    className="p-4 rounded-xl bg-surface-subtle border border-line text-sm text-ink leading-relaxed min-h-[220px] whitespace-pre-wrap animate-slide-fade"
                  >
                    {currentSlide.notes.trim() || (
                      <span className="text-ink-secondary italic">
                        No talking points or notes entered for this slide.
                      </span>
                    )}
                  </div>
                </div>

                {/* Slide Quick Navigation Pill Selector */}
                <div className="pt-2">
                  <span className="text-[11px] font-semibold text-ink-secondary uppercase tracking-wider block mb-2">
                    Slide Index
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {config.slides.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => navigateToSlide(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          idx === currentSlideIndex
                            ? 'bg-ink text-white font-semibold shadow-card'
                            : 'bg-surface-subtle text-ink border border-line hover:bg-[#EBEDEF]'
                        }`}
                      >
                        Slide {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </div>

            <CardFooter className="py-3 px-5 flex items-center justify-between border-t border-line bg-surface-subtle/60">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrevSlide}
                disabled={currentSlideIndex === 0}
                leftIcon={<ChevronLeft className="w-4 h-4" />}
              >
                Previous Slide
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={
                  currentSlideIndex === config.slides.length - 1
                    ? () => setExitModalOpen(true)
                    : handleNextSlide
                }
                rightIcon={
                  currentSlideIndex === config.slides.length - 1 ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )
                }
              >
                {currentSlideIndex === config.slides.length - 1
                  ? 'Complete Rehearsal'
                  : 'Next Slide'}
              </Button>
            </CardFooter>
          </Card>
        </div>

        {/* Right Column: Visual Pacing Stopwatch & Hardware Feeds (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pacing Stopwatch Card */}
          <Card className="border-line shadow-card">
            <CardHeader className="py-3 px-5 border-b border-line">
              <span className="text-xs font-semibold text-ink">
                Rehearsal Speaking Stopwatch
              </span>
            </CardHeader>

            <CardContent className="p-5 space-y-4">
              {/* Big Digital Clock */}
              <div className="text-center py-2">
                <div className={`font-mono text-4xl sm:text-5xl font-black tracking-tight tabular-nums transition-colors duration-200 ${timerColor}`}>
                  {timer.formattedTime}
                </div>
                <div className="text-xs text-ink-secondary mt-1 flex flex-wrap items-center justify-center gap-1.5 tabular-nums">
                  <span>Target: {timer.formatTime(targetSeconds)}</span>
                  <span>•</span>
                  <span>{isOvertime ? 'Over Boundary' : `${timer.formatTime(targetSeconds - timer.seconds)} Remaining`}</span>
                </div>
              </div>

              {/* Progress & Boundary Bar */}
              <div className="space-y-1.5">
                <div className="w-full h-3 rounded-full bg-surface-subtle border border-line overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                  <span>Start (00:00)</span>
                  <span className="font-medium text-ink">{progressPercent}% of Time Used</span>
                  <span>Target ({config.targetDurationMinutes}:00)</span>
                </div>
              </div>

              {/* Status Notice */}
              <div
                className={`p-3 rounded-lg border text-xs ${
                  isOvertime
                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] font-medium'
                    : isWarning
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309] font-medium'
                    : 'bg-accent-tint border-accent-border text-accent-dark font-medium'
                }`}
              >
                {isOvertime ? (
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                    <span>Time boundary exceeded. Aim to conclude your presentation smoothly.</span>
                  </div>
                ) : isWarning ? (
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                    <span>Approaching final 25% of allotted duration. Transition to concluding points.</span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                    <span>Pacing on track. Keep speech delivery measured and clear.</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Self-View Camera Preview Card (Opt-in) */}
          <Card>
            <CardHeader className="py-2.5 px-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-accent" />
                Presenter Self-View
              </span>
              <Badge variant={camera.status === 'active' ? 'success' : 'neutral'} size="sm">
                {camera.status === 'active' ? 'Live' : 'Off'}
              </Badge>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              <div className="relative aspect-video w-full rounded-lg bg-ink border border-line overflow-hidden flex items-center justify-center">
                {camera.status === 'active' && camera.stream ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover transform -scale-x-100 animate-fade-in"
                      aria-label="Presenter self-view preview"
                    />
                    <HandLandmarkOverlay
                      hands={gesture.telemetry.hands}
                      active={gestureEnabled && gesture.telemetry.inferenceActive}
                      videoRef={videoRef}
                    />
                    <FaceLandmarkOverlay
                      guidePoints={headPose.telemetry.guidePoints}
                      active={
                        headPoseEnabled &&
                        !headPosePaused &&
                        faceOverlayVisible &&
                        headPose.telemetry.trackingStatus === 'face_detected'
                      }
                      videoRef={videoRef}
                    />
                  </>
                ) : (
                  <div className="text-center p-3 text-white/60">
                    <VideoOff className="w-6 h-6 mx-auto mb-1 stroke-[1.5]" />
                    <span className="text-[11px] block">Webcam self-view is disabled</span>
                  </div>
                )}
              </div>

              {camera.error && (
                <Alert variant="error" title={camera.error.message}>
                  <p className="text-[11px]">{camera.error.recoveryAction}</p>
                </Alert>
              )}

              <div>
                {camera.status === 'active' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => {
                      setGestureEnabled(false);
                      setHeadPoseEnabled(false);
                      setHeadPosePaused(false);
                      camera.stopCamera();
                    }}
                    leftIcon={<VideoOff className="w-3.5 h-3.5" />}
                  >
                    Turn Off Self-View
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => camera.startCamera()}
                    isLoading={camera.status === 'checking'}
                    leftIcon={<Video className="w-3.5 h-3.5 text-accent" />}
                  >
                    Enable Presenter Self-View
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Opt-in Head Orientation Monitor */}
          <HeadOrientationMonitorPanel
            isCameraActive={camera.status === 'active' && Boolean(camera.stream)}
            isEnabled={headPoseEnabled}
            isPaused={headPosePaused}
            overlayVisible={faceOverlayVisible}
            delegateUsed={headPose.delegateUsed}
            onToggleEnabled={() => {
              setHeadPoseEnabled((prev) => !prev);
              setHeadPosePaused(false);
            }}
            onTogglePause={() => setHeadPosePaused((prev) => !prev)}
            onToggleOverlay={() => setFaceOverlayVisible((prev) => !prev)}
            telemetry={headPose.telemetry}
          />

          {/* Opt-in Hand Landmark & Gesture Monitor */}
          <GestureMonitorPanel
            isCameraActive={camera.status === 'active' && Boolean(camera.stream)}
            isEnabled={gestureEnabled}
            onToggle={() => setGestureEnabled((prev) => !prev)}
            telemetry={gesture.telemetry}
          />

          {/* Microphone Acoustic Signal Level Meter (Opt-in) */}
          <Card>
            <CardHeader className="py-2.5 px-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-accent" />
                Microphone Audio Signal
              </span>
              <Badge variant={microphone.status === 'active' ? 'success' : 'neutral'} size="sm">
                {microphone.status === 'active' ? 'Active' : 'Off'}
              </Badge>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              {microphone.status === 'active' ? (
                <>
                  <AudioLevelBars level={microphone.audioLevel} barCount={12} />
                  <div className="flex items-center justify-between text-[10px] text-ink-secondary">
                    <span>Input: {microphone.audioLevel > 5 ? 'Speaking Detected' : 'Silent'}</span>
                    <span className="font-mono tabular-nums text-ink">{microphone.audioLevel}%</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs"
                    onClick={microphone.stopMicrophone}
                    leftIcon={<MicOff className="w-3.5 h-3.5" />}
                  >
                    Stop Microphone Meter
                  </Button>
                </>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full text-xs"
                  onClick={() => microphone.startMicrophone()}
                  isLoading={microphone.status === 'checking'}
                  leftIcon={<Mic className="w-3.5 h-3.5 text-accent" />}
                >
                  Enable Microphone Meter
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Modal to End Rehearsal Early or Retry Completion */}
      <Modal
        isOpen={exitModalOpen}
        onClose={handleCloseExitModal}
        title={
          preservedSummary
            ? 'Backend Completion Sync Failed'
            : 'Complete Presentation Rehearsal?'
        }
        description={
          preservedSummary
            ? 'Your local rehearsal summary and telemetry have been safely preserved. Retry backend completion or continue with the local summary.'
            : 'Conclude your presentation rehearsal session and view your pacing summary.'
        }
        footer={
          preservedSummary ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleUsePreservedLocalSummary}
                disabled={isFinalizing}
              >
                View Preserved Local Summary
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isFinalizing}
                onClick={() => void attemptBackendFinalize()}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                {isFinalizing ? 'Retrying Sync…' : 'Retry Backend Completion'}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setExitModalOpen(false)}
                disabled={isFinalizing}
              >
                Continue Rehearsing
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isFinalizing}
                onClick={() => {
                  setExitModalOpen(false);
                  handleCancelSession();
                }}
              >
                Discard & Exit
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isFinalizing}
                onClick={() => {
                  finalizeSession();
                }}
              >
                {isFinalizing ? 'Saving & Completing…' : 'Finish and View Pacing Summary'}
              </Button>
            </>
          )
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-ink-secondary">
            Elapsed rehearsal time:{' '}
            <span className="font-mono font-bold text-ink">
              {preservedSummary
                ? timer.formatTime(preservedSummary.actualDurationSeconds)
                : timer.formattedTime}
            </span>
            . Target was {config.targetDurationMinutes} minutes.
          </p>

          {isLiveMode && presentationId && !preservedSummary && (
            <Alert variant="info" title="Live Backend Session Notice">
              Completing submits any collected vision telemetry and persists your report. Discarding clears local hardware buffers cleanly, while the backend session may remain in <span className="font-mono">in_progress</span> status because no abandon endpoint exists.
            </Alert>
          )}

          {completionError && (
            <Alert variant="error" title="Could not complete presentation on backend">
              {completionError}
            </Alert>
          )}

          {telemetryWarnings.length > 0 && (
            <Alert variant="warning" title="Telemetry sync warnings">
              <ul className="list-disc pl-4 space-y-1">
                {telemetryWarnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            </Alert>
          )}
        </div>
      </Modal>
    </div>
  );
}
