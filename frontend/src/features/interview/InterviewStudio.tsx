import { useState, useEffect, useRef } from 'react';
import {
  Pause,
  Play,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  StopCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Badge,
  Textarea,
  Modal,
  Alert,
  AudioLevelBars,
} from '../../components/common';
import {
  InterviewConfig,
  InterviewQuestion,
  InterviewSessionSummary,
  QuestionAnswer,
} from '../../types/session';
import { useCamera } from '../../hooks/useCamera';
import { useMicrophone } from '../../hooks/useMicrophone';
import { useStudioTimer } from '../../hooks/useStudioTimer';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useGestureRecognition } from '../../hooks/useGestureRecognition';
import { useHeadOrientation } from '../../hooks/useHeadOrientation';
import {
  HandLandmarkOverlay,
  GestureMonitorPanel,
  FaceLandmarkOverlay,
  HeadOrientationMonitorPanel,
} from '../vision';

export interface InterviewStudioProps {
  config: InterviewConfig;
  questions: InterviewQuestion[];
  onComplete: (summary: InterviewSessionSummary) => void;
  onCancel: () => void;
}

export function InterviewStudio({
  config,
  questions,
  onComplete,
  onCancel,
}: InterviewStudioProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { text: string; timeSeconds: number; inputMethod: 'manual' | 'speech' }>>({});
  const [currentText, setCurrentText] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [headPoseEnabled, setHeadPoseEnabled] = useState(false);
  const [headPosePaused, setHeadPosePaused] = useState(false);
  const [faceOverlayVisible, setFaceOverlayVisible] = useState(true);

  const videoRef = useRef<HTMLVideoElement>(null);
  const textBeforeDictationRef = useRef<string>('');
  const questionStartTimeRef = useRef<number>(0);

  // Studio Timer
  const timer = useStudioTimer({ initialSeconds: 0, countDown: false });

  // Opt-in Hardware Hooks
  const camera = useCamera({ idealWidth: 640, idealHeight: 480, idealFrameRate: 24 });
  const microphone = useMicrophone();
  const speech = useSpeechRecognition();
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

  // Start timer on mount
  useEffect(() => {
    timer.start();
    return () => {
      timer.stop();
      camera.stopCamera();
      microphone.stopMicrophone();
      speech.stopListening();
      gesture.disposeRecognizer();
      headPose.disposeLandmarker();
    };
  }, []); // Run on mount/unmount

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

  const currentQuestion = questions[currentIndex] || questions[0];

  // Load existing answer when question changes
  useEffect(() => {
    const existing = answers[currentQuestion.id]?.text || '';
    setCurrentText(existing);
    textBeforeDictationRef.current = existing;
    setShowHint(false);
    speech.resetTranscript();
    setIsDictating(false);
    questionStartTimeRef.current = timer.seconds;
  }, [currentIndex, currentQuestion.id]);

  // Handle Speech-to-text transcript append while strictly preserving manually typed text
  useEffect(() => {
    if (isDictating && speech.transcript) {
      const base = textBeforeDictationRef.current.trim();
      const combined = base ? `${base} ${speech.transcript}` : speech.transcript;
      setCurrentText(combined);
    }
  }, [speech.transcript, isDictating]);

  // Save answer to volatile state with actual elapsed seconds
  const saveCurrentAnswer = (method: 'manual' | 'speech' = 'manual') => {
    const elapsedOnQuestion = Math.max(1, timer.seconds - questionStartTimeRef.current);
    questionStartTimeRef.current = timer.seconds;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        text: currentText,
        timeSeconds: (prev[currentQuestion.id]?.timeSeconds || 0) + elapsedOnQuestion,
        inputMethod: method,
      },
    }));
  };

  const handleNext = () => {
    saveCurrentAnswer(isDictating ? 'speech' : 'manual');
    if (isDictating) {
      speech.stopListening();
      setIsDictating(false);
    }

    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      finalizeSession();
    }
  };

  const handlePrevious = () => {
    saveCurrentAnswer(isDictating ? 'speech' : 'manual');
    if (isDictating) {
      speech.stopListening();
      setIsDictating(false);
    }

    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const toggleDictation = () => {
    if (isDictating) {
      speech.stopListening();
      setIsDictating(false);
      textBeforeDictationRef.current = currentText;
      saveCurrentAnswer('speech');
    } else {
      textBeforeDictationRef.current = currentText;
      speech.startListening();
      setIsDictating(true);
    }
  };

  const handleCancelSession = () => {
    timer.stop();
    camera.stopCamera();
    microphone.stopMicrophone();
    speech.stopListening();
    gesture.disposeRecognizer();
    headPose.disposeLandmarker();
    onCancel();
  };

  const finalizeSession = () => {
    timer.stop();
    camera.stopCamera();
    microphone.stopMicrophone();
    speech.stopListening();
    const gestureSummary = gesture.getSummary();
    const headOrientationSummary = headPose.getSummary();
    gesture.disposeRecognizer();
    headPose.disposeLandmarker();

    const currentElapsed = Math.max(1, timer.seconds - questionStartTimeRef.current);
    const compiledAnswers: QuestionAnswer[] = questions.map((q) => {
      const entry = answers[q.id];
      const text = q.id === currentQuestion.id ? currentText : entry?.text || '';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      const timeSpent =
        q.id === currentQuestion.id
          ? (entry?.timeSeconds || 0) + currentElapsed
          : entry?.timeSeconds || Math.max(1, Math.round(timer.seconds / questions.length));

      return {
        questionId: q.id,
        questionText: q.question,
        answerText: text,
        timeSpentSeconds: timeSpent,
        inputMethod: entry?.inputMethod || (isDictating ? 'speech' : 'manual'),
        wordCount: words,
      };
    });

    onComplete({
      candidateName: config.candidateName,
      category: config.category,
      difficulty: config.difficulty,
      totalTimeSeconds: timer.seconds,
      questionsTotal: questions.length,
      questionsAnswered: compiledAnswers.filter((a) => a.answerText.trim().length > 0).length,
      answers: compiledAnswers,
      gestureSummary,
      headOrientationSummary,
      completedAt: new Date().toISOString(),
    });
  };

  const currentWords = currentText.trim() ? currentText.trim().split(/\s+/).length : 0;
  const questionProgressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="space-y-6 animate-fade-up max-w-6xl mx-auto">
      {/* Studio Header Bar */}
      <div className="rounded-xl bg-slate-900/95 border border-slate-800 shadow-surface-highlight overflow-hidden">
        <div className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
            <Badge variant="default" size="md" className="tabular-nums">
              Question {currentIndex + 1} of {questions.length}
            </Badge>
            <span className="text-xs text-slate-400 capitalize">
              {config.category.replace('_', ' ')} • {config.difficulty}
            </span>
          </div>

          {/* Center Timer */}
          <div className="flex items-center gap-2 bg-slate-950 px-3.5 py-1.5 rounded-lg border border-slate-800">
            <span
              className={`w-2 h-2 rounded-full ${
                timer.isPaused ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
              }`}
              aria-hidden="true"
            />
            <span
              className="font-mono text-base font-bold text-slate-100 tabular-nums"
              aria-label="Session Timer"
            >
              {timer.formattedTime}
            </span>
            <span className="text-[11px] text-slate-400 uppercase tracking-wider ml-1">
              {timer.isPaused ? 'Paused' : 'Elapsed'}
            </span>
          </div>

          {/* Studio Controls */}
          <div className="flex items-center gap-2">
            {timer.isPaused ? (
              <Button
                variant="outline"
                size="sm"
                onClick={timer.resume}
                leftIcon={<Play className="w-3.5 h-3.5 text-emerald-400" />}
              >
                Resume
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
              End Session
            </Button>
          </div>
        </div>

        {/* Animated Question Progress Bar */}
        <div
          className="h-1 w-full bg-slate-950"
          role="progressbar"
          aria-valuenow={questionProgressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Interview question progress"
        >
          <div
            className="h-full bg-gradient-to-r from-brand-600 to-violet-500 transition-all duration-300 ease-out"
            style={{ width: `${questionProgressPercent}%` }}
          />
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Question Prompt & Answer Area (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Question Prompt Card */}
          <Card className="border-brand-800/40">
            <CardHeader className="pb-3">
              <div key={currentQuestion.id} className="animate-slide-fade">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold tracking-wider uppercase text-brand-400">
                      Active Interview Prompt
                    </span>
                    {currentQuestion.category !== config.category && (
                      <Badge variant="neutral" size="sm">
                        Cross-Domain: {currentQuestion.category.replace('_', ' ')}
                      </Badge>
                    )}
                    {currentQuestion.difficulty !== config.difficulty && (
                      <Badge variant="neutral" size="sm">
                        Level: {currentQuestion.difficulty}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums">
                    Target: ~{currentQuestion.suggestedDurationSeconds}s
                  </span>
                </div>
                <CardTitle className="text-lg text-slate-100 mt-2 leading-snug">
                  {currentQuestion.question}
                </CardTitle>
              </div>
            </CardHeader>

            <CardContent className="pt-2">
              {showHint ? (
                <div className="p-3 rounded-lg bg-indigo-950/40 border border-indigo-800/50 text-xs text-slate-300 space-y-1 animate-fade-in">
                  <div className="flex items-center justify-between font-semibold text-brand-300">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Answer Structuring Guidance
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHint(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      Hide
                    </button>
                  </div>
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    {currentQuestion.hint}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 font-medium transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  Show structuring hints
                </button>
              )}
            </CardContent>
          </Card>

          {/* Answer Capture Container */}
          <Card>
            <CardHeader className="py-3 px-5 border-b border-slate-800/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  Your Answer Response
                </span>
                <Badge variant="neutral" size="sm" className="tabular-nums">
                  {currentWords} words
                </Badge>
              </div>

              {/* Optional Voice Dictation Button */}
              {speech.isSupported ? (
                <Button
                  variant={isDictating ? 'danger' : 'outline'}
                  size="sm"
                  onClick={toggleDictation}
                  leftIcon={
                    isDictating ? (
                      <Mic className="w-3.5 h-3.5 animate-pulse text-white" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-violet-400" />
                    )
                  }
                >
                  {isDictating ? 'Stop Voice Input' : 'Voice Dictation'}
                </Button>
              ) : (
                <span className="text-[10px] text-slate-500">
                  Web Speech API unavailable in this browser (Manual text only)
                </span>
              )}
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              {isDictating && (
                <div className="p-2.5 rounded bg-violet-950/40 border border-violet-800/50 flex items-center justify-between text-xs text-violet-200 animate-fade-in">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-violet-400 animate-ping" />
                    Listening in English (US)... Speak into your microphone.
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Native Browser Speech API
                  </span>
                </div>
              )}

              <Textarea
                rows={9}
                value={currentText}
                onChange={(e) => setCurrentText(e.target.value)}
                placeholder="Type your response here using the keyboard, or use Voice Dictation above..."
                className="bg-slate-950/80 font-normal leading-relaxed text-slate-100"
              />

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Keyboard manual entry is always supported as primary fallback.</span>
                <span>{currentText.length} characters</span>
              </div>
            </CardContent>

            <CardFooter className="py-3 px-5 flex items-center justify-between bg-slate-950/40">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrevious}
                disabled={currentIndex === 0}
                leftIcon={<ChevronLeft className="w-4 h-4" />}
              >
                Previous
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={handleNext}
                rightIcon={
                  currentIndex === questions.length - 1 ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )
                }
              >
                {currentIndex === questions.length - 1 ? 'Finish Interview' : 'Next Question'}
              </Button>
            </CardFooter>
          </Card>
        </div>

        {/* Right Column: Hardware Feeds & Live Telemetry (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Webcam Viewfinder Card (Opt-in) */}
          <Card>
            <CardHeader className="py-3 px-4 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Video className="w-3.5 h-3.5 text-brand-400" />
                <span>Webcam Self-View</span>
              </div>
              <Badge variant={camera.status === 'active' ? 'success' : 'neutral'} size="sm">
                {camera.status === 'active' ? 'Live Mirror' : 'Inactive'}
              </Badge>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              <div className="aspect-video w-full rounded-lg bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center relative">
                {camera.status === 'active' && camera.stream ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover transform -scale-x-100 animate-fade-in"
                      aria-label="Webcam self-view preview"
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
                  <div className="text-center p-4 text-slate-500">
                    <VideoOff className="w-8 h-8 mx-auto mb-1 stroke-[1.5]" />
                    <span className="text-[11px] block">Camera preview is off</span>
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
                    Hide Self-View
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
                    Enable Self-View Mirror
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

          {/* Microphone Signal Level Meter Card (Opt-in) */}
          <Card>
            <CardHeader className="py-3 px-4 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Volume2 className="w-3.5 h-3.5 text-violet-400" />
                <span>Microphone Level</span>
              </div>
              <Badge variant={microphone.status === 'active' ? 'success' : 'neutral'} size="sm">
                {microphone.status === 'active' ? 'Active Meter' : 'Off'}
              </Badge>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              {microphone.status === 'active' ? (
                <>
                  <AudioLevelBars level={microphone.audioLevel} barCount={12} />
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Input: {microphone.audioLevel > 5 ? 'Signal Detected' : 'Silent'}</span>
                    <span className="font-mono tabular-nums">{microphone.audioLevel}%</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs"
                    onClick={microphone.stopMicrophone}
                    leftIcon={<MicOff className="w-3.5 h-3.5" />}
                  >
                    Stop Mic Level Meter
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
                  Enable Audio Input Meter
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Real-time Session Progress Card */}
          <Card>
            <CardHeader className="py-3 px-4">
              <span className="text-xs font-semibold text-slate-200">Progress Checklist</span>
            </CardHeader>
            <CardContent className="p-4 space-y-2">
              {questions.map((q, idx) => {
                const isAnswered = Boolean(
                  answers[q.id]?.text?.trim() || (idx === currentIndex && currentText.trim())
                );
                const isCurrent = idx === currentIndex;
                const handleSelect = () => {
                  saveCurrentAnswer(isDictating ? 'speech' : 'manual');
                  if (isDictating) {
                    speech.stopListening();
                    setIsDictating(false);
                  }
                  setCurrentIndex(idx);
                };

                return (
                  <div
                    key={q.id}
                    role="button"
                    tabIndex={0}
                    onClick={handleSelect}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelect();
                      }
                    }}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`p-2 rounded-lg border text-xs cursor-pointer transition-colors flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                      isCurrent
                        ? 'bg-brand-950/60 border-brand-800 text-brand-300 font-semibold'
                        : isAnswered
                        ? 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-900'
                        : 'bg-transparent border-slate-800/60 text-slate-500 hover:bg-slate-900'
                    }`}
                  >
                    <span className="truncate pr-2">
                      {idx + 1}. {q.question}
                    </span>
                    {isAnswered && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Modal to End Session Early */}
      <Modal
        isOpen={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        title="End Interview Session?"
        description="Are you sure you want to end this interview session early? All typed answers so far will be preserved in your summary."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setExitModalOpen(false)}>
              Resume Interview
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
              variant="danger"
              size="sm"
              onClick={() => {
                setExitModalOpen(false);
                finalizeSession();
              }}
            >
              End and View Summary
            </Button>
          </>
        }
      >
        <p className="text-xs text-slate-400">
          You have answered {Object.values(answers).filter((a) => a.text.trim()).length + (currentText.trim() ? 1 : 0)} of {questions.length} questions.
        </p>
      </Modal>
    </div>
  );
}
