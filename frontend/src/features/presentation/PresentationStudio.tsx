import { useState, useEffect, useRef } from 'react';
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
  onComplete: (summary: PresentationSessionSummary) => void;
  onCancel: () => void;
}

export function PresentationStudio({
  config,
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

  const videoRef = useRef<HTMLVideoElement>(null);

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
  });
  const headPose = useHeadOrientation({
    videoRef,
    isCameraActive: camera.status === 'active' && Boolean(camera.stream),
    enabled: headPoseEnabled,
    isPaused: headPosePaused,
    includeOverlayPoints: faceOverlayVisible,
  });

  // Track slide visits
  useEffect(() => {
    setVisitedSlides((prev) => new Set(prev).add(currentSlideIndex));
  }, [currentSlideIndex]);

  // Start timer on mount
  useEffect(() => {
    timer.start();
    return () => {
      timer.stop();
      camera.stopCamera();
      microphone.stopMicrophone();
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
      setCurrentSlideIndex((prev) => prev + 1);
    }
  };

  const handlePrevSlide = () => {
    if (currentSlideIndex > 0) {
      setCurrentSlideIndex((prev) => prev - 1);
    }
  };

  const handleCancelSession = () => {
    timer.stop();
    camera.stopCamera();
    microphone.stopMicrophone();
    gesture.disposeRecognizer();
    headPose.disposeLandmarker();
    onCancel();
  };

  const finalizeSession = () => {
    timer.stop();
    camera.stopCamera();
    microphone.stopMicrophone();
    const gestureSummary = gesture.getSummary();
    const headOrientationSummary = headPose.getSummary();
    gesture.disposeRecognizer();
    headPose.disposeLandmarker();

    const elapsed = timer.seconds;
    const variance = elapsed - targetSeconds;

    onComplete({
      title: config.title,
      targetDurationSeconds: targetSeconds,
      actualDurationSeconds: elapsed,
      varianceSeconds: variance,
      completedSlides: visitedSlides.size,
      totalSlides: config.slides.length,
      gestureSummary,
      headOrientationSummary,
      completedAt: new Date().toISOString(),
    });
  };

  // Pacing calculations
  const progressPercent = Math.min(100, Math.round((timer.seconds / targetSeconds) * 100));
  const isOvertime = timer.seconds > targetSeconds;
  const isWarning = !isOvertime && timer.seconds >= targetSeconds * 0.75;

  const timerColor = isOvertime
    ? 'text-rose-400'
    : isWarning
    ? 'text-amber-400'
    : 'text-emerald-400';

  const barColor = isOvertime
    ? 'bg-rose-500'
    : isWarning
    ? 'bg-amber-400'
    : 'bg-emerald-500';

  return (
    <div className="space-y-6 animate-fade-up max-w-6xl mx-auto">
      {/* Studio Top Control Bar */}
      <div className="rounded-xl bg-slate-900/95 border border-slate-800 shadow-surface-highlight p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start min-w-0">
          <Badge variant="default" size="md" className="tabular-nums shrink-0">
            Slide {currentSlideIndex + 1} of {config.slides.length}
          </Badge>
          <span className="text-xs text-slate-300 font-semibold truncate max-w-[200px] sm:max-w-xs">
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
              leftIcon={<Play className="w-3.5 h-3.5 text-emerald-400" />}
            >
              Resume Rehearsal
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={timer.pause}
              leftIcon={<Pause className="w-3.5 h-3.5 text-amber-400" />}
            >
              Pause
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExitModalOpen(true)}
            className="text-rose-400 hover:text-rose-300 hover:bg-rose-950/40"
            leftIcon={<StopCircle className="w-3.5 h-3.5" />}
          >
            End Rehearsal
          </Button>
        </div>
      </div>

      {/* Main Studio Dual-Panel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Slide Notes & Talking Points (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="h-full flex flex-col justify-between">
            <div>
              <CardHeader className="pb-3 border-b border-slate-800/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold tracking-wider uppercase text-violet-400 flex items-center gap-1.5">
                    <Presentation className="w-3.5 h-3.5" />
                    Presenter Slide Outline
                  </span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    Slide {currentSlideIndex + 1} of {config.slides.length}
                  </span>
                </div>
                <CardTitle
                  key={`title-${currentSlideIndex}`}
                  className="text-lg text-slate-100 mt-2 animate-slide-fade"
                >
                  {currentSlide.title}
                </CardTitle>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Talking Points &amp; Notes
                  </span>
                  <div
                    key={`notes-${currentSlideIndex}`}
                    className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 leading-relaxed min-h-[220px] whitespace-pre-wrap animate-slide-fade"
                  >
                    {currentSlide.notes.trim() || (
                      <span className="text-slate-500 italic">
                        No talking points or notes entered for this slide.
                      </span>
                    )}
                  </div>
                </div>

                {/* Slide Quick Navigation Pill Selector */}
                <div className="pt-2">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                    Slide Index
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {config.slides.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setCurrentSlideIndex(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          idx === currentSlideIndex
                            ? 'bg-violet-600 text-white font-semibold shadow-sm shadow-violet-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        Slide {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </div>

            <CardFooter className="py-3 px-5 flex items-center justify-between border-t border-slate-800/60 bg-slate-950/40">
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
          <Card className="border-violet-800/40">
            <CardHeader className="py-3 px-5 border-b border-slate-800/60">
              <span className="text-xs font-semibold text-slate-200">
                Rehearsal Speaking Stopwatch
              </span>
            </CardHeader>

            <CardContent className="p-5 space-y-4">
              {/* Big Digital Clock */}
              <div className="text-center py-2">
                <div className={`font-mono text-4xl sm:text-5xl font-black tracking-tight tabular-nums transition-colors duration-200 ${timerColor}`}>
                  {timer.formattedTime}
                </div>
                <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center justify-center gap-1.5 tabular-nums">
                  <span>Target: {timer.formatTime(targetSeconds)}</span>
                  <span>•</span>
                  <span>{isOvertime ? 'Over Boundary' : `${timer.formatTime(targetSeconds - timer.seconds)} Remaining`}</span>
                </div>
              </div>

              {/* Progress & Boundary Bar */}
              <div className="space-y-1.5">
                <div className="w-full h-3 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Start (00:00)</span>
                  <span className="font-medium text-slate-300">{progressPercent}% of Time Used</span>
                  <span>Target ({config.targetDurationMinutes}:00)</span>
                </div>
              </div>

              {/* Status Notice */}
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                {isOvertime ? (
                  <div className="flex items-start gap-2 text-rose-400 font-medium">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Time boundary exceeded. Aim to conclude your presentation smoothly.</span>
                  </div>
                ) : isWarning ? (
                  <div className="flex items-start gap-2 text-amber-400 font-medium">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Approaching final 25% of allotted duration. Transition to concluding points.</span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Pacing on track. Keep speech delivery measured and clear.</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Self-View Camera Preview Card (Opt-in) */}
          <Card>
            <CardHeader className="py-2.5 px-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-brand-400" />
                Presenter Self-View
              </span>
              <Badge variant={camera.status === 'active' ? 'success' : 'neutral'} size="sm">
                {camera.status === 'active' ? 'Live' : 'Off'}
              </Badge>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              <div className="relative aspect-video w-full rounded-lg bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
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
                  <div className="text-center p-3 text-slate-500">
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
                    leftIcon={<Video className="w-3.5 h-3.5 text-brand-400" />}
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
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-violet-400" />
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
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Input: {microphone.audioLevel > 5 ? 'Speaking Detected' : 'Silent'}</span>
                    <span className="font-mono tabular-nums">{microphone.audioLevel}%</span>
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
                  leftIcon={<Mic className="w-3.5 h-3.5 text-violet-400" />}
                >
                  Enable Microphone Meter
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Modal to End Rehearsal Early */}
      <Modal
        isOpen={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        title="Complete Presentation Rehearsal?"
        description="Conclude your presentation rehearsal session and view your pacing summary."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setExitModalOpen(false)}>
              Continue Rehearsing
            </Button>
            <Button
              variant="outline"
              size="sm"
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
              onClick={() => {
                setExitModalOpen(false);
                finalizeSession();
              }}
            >
              Finish and View Pacing Summary
            </Button>
          </>
        }
      >
        <p className="text-xs text-slate-400">
          Elapsed rehearsal time: <span className="font-mono font-bold text-slate-200">{timer.formattedTime}</span>. Target was {config.targetDurationMinutes} minutes.
        </p>
      </Modal>
    </div>
  );
}
