import { useState, useEffect, useRef, useCallback } from 'react';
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
  RefreshCw,
  Lock,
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
  abandonInterview,
  analyzeAudioRecording,
  completeInterview,
  getAudioRecording,
  getAudioSpeechReport,
  getAudioTranscript,
  getInterviewReport,
  getNextAdaptiveQuestion,
  submitAudioAnswerEvaluation,
  submitInterviewGestures,
  submitInterviewHeadOrientation,
  submitTextAnswerEvaluation,
  toNormalizedApiError,
  uploadAudioRecording,
  ApiClientError,
} from '../../services/api';
import type {
  ActiveQuestionDetailResponse,
  AnswerEvaluationResponse,
  GestureObservationSample,
  HeadOrientationSample,
  InterviewPerformanceReportResponse,
  SessionUuid,
} from '../../types/api';
import {
  InterviewConfig,
  InterviewQuestion,
  InterviewSessionSummary,
  QuestionAnswer,
} from '../../types/session';
import { useCamera } from '../../hooks/useCamera';
import { useMicrophone } from '../../hooks/useMicrophone';
import { useAudioRecorder, type RecordedAudioResult } from '../../hooks/useAudioRecorder';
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
import {
  QuestionAudioRecorderPanel,
  type QuestionAudioState,
} from './QuestionAudioRecorderPanel';

export interface InterviewStudioProps {
  config: InterviewConfig;
  questions: InterviewQuestion[];
  interviewId?: SessionUuid;
  initialLiveQuestion?: ActiveQuestionDetailResponse;
  isLiveMode?: boolean;
  onComplete: (summary: InterviewSessionSummary) => void;
  onCancel: () => void;
}

interface StoredAnswerEntry {
  text: string;
  timeSeconds: number;
  inputMethod: 'manual' | 'speech';
  questionText?: string;
  category?: string;
  difficulty?: string;
}

interface CachedEvaluationEntry {
  evaluatedText: string;
  answerSource: 'text' | 'audio_transcript';
  recordingId?: SessionUuid;
  evaluation: AnswerEvaluationResponse;
}

interface PendingInterviewFinalizeState {
  summary: InterviewSessionSummary;
  finalQuestionId: string | null;
  finalAnswerText: string;
  headSamples: HeadOrientationSample[];
  gestureSamples: GestureObservationSample[];
  finalAnswerEvaluated: boolean;
  interviewCompleted: boolean;
  headSubmitted: boolean;
  gestureSubmitted: boolean;
  latestReport: InterviewPerformanceReportResponse | null;
}

export function InterviewStudio({
  config,
  questions,
  interviewId,
  initialLiveQuestion,
  isLiveMode = false,
  onComplete,
  onCancel,
}: InterviewStudioProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [liveQueue, setLiveQueue] = useState<ActiveQuestionDetailResponse[]>(() =>
    initialLiveQuestion ? [initialLiveQuestion] : [],
  );
  const [answers, setAnswers] = useState<Record<string, StoredAnswerEntry>>({});
  const [currentText, setCurrentText] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [headPoseEnabled, setHeadPoseEnabled] = useState(false);
  const [headPosePaused, setHeadPosePaused] = useState(false);
  const [faceOverlayVisible, setFaceOverlayVisible] = useState(true);

  const [evaluationsByIqId, setEvaluationsByIqId] = useState<
    Record<string, AnswerEvaluationResponse>
  >({});
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isAbandoning, setIsAbandoning] = useState(false);
  const [liveActionError, setLiveActionError] = useState<string | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [telemetryWarnings, setTelemetryWarnings] = useState<string[]>([]);
  const [preservedSummary, setPreservedSummary] = useState<InterviewSessionSummary | null>(null);
  const [audioStatesByIqId, setAudioStatesByIqId] = useState<Record<string, QuestionAudioState>>({});
  const [unuploadedAdvancePromptIqId, setUnuploadedAdvancePromptIqId] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const textBeforeDictationRef = useRef<string>('');
  const questionStartTimeRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const isTransitioningRef = useRef<boolean>(false);
  const liveEvalCacheRef = useRef<Record<string, CachedEvaluationEntry>>({});
  const pendingFinalizeRef = useRef<PendingInterviewFinalizeState | null>(null);
  const audioStatesRef = useRef<Record<string, QuestionAudioState>>({});
  audioStatesRef.current = audioStatesByIqId;
  const previewUrlsRef = useRef<Set<string>>(new Set());
  const recordingTargetIqIdRef = useRef<string>('');

  const revokePreviewUrl = useCallback((url: string | null | undefined) => {
    if (!url) return;
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors
    }
    previewUrlsRef.current.delete(url);
  }, []);

  const revokeAllPreviewUrls = useCallback(() => {
    previewUrlsRef.current.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore revoke errors
      }
    });
    previewUrlsRef.current.clear();
  }, []);

  const storeRecordedAudioForQuestion = useCallback(
    (iqId: string, result: RecordedAudioResult, autoStopReason?: 'max_duration' | 'max_size' | 'device_ended') => {
      if (!iqId) return;
      const existingUrl = audioStatesRef.current[iqId]?.previewUrl;
      revokePreviewUrl(existingUrl);

      const previewUrl = URL.createObjectURL(result.blob);
      previewUrlsRef.current.add(previewUrl);

      const reasonNotice =
        autoStopReason === 'max_duration'
          ? 'Recording reached the 10-minute safety cap and stopped automatically.'
          : autoStopReason === 'max_size'
          ? 'Recording neared the 25 MB upload limit and stopped automatically.'
          : autoStopReason === 'device_ended'
          ? 'Microphone disconnected; captured audio up to disconnection was saved locally.'
          : null;

      setUnuploadedAdvancePromptIqId(null);
      setAudioStatesByIqId((prev) => ({
        ...prev,
        [iqId]: {
          phase: 'ready_to_upload',
          localBlob: result.blob,
          previewUrl,
          fileName: result.fileName,
          mimeType: result.mimeType,
          sizeBytes: result.sizeBytes,
          durationSeconds: result.durationSeconds,
          wasConvertedToWav: result.wasConvertedToWav,
          recording: null,
          speechReport: null,
          transcript: null,
          error: reasonNotice,
          audioEvalError: null,
          isEvaluatingAudio: false,
        },
      }));
    },
    [revokePreviewUrl],
  );

  // Studio Timer
  const timer = useStudioTimer({ initialSeconds: 0, countDown: false });

  // Opt-in Hardware Hooks
  const camera = useCamera({ idealWidth: 640, idealHeight: 480, idealFrameRate: 24 });
  const microphone = useMicrophone();
  const audioRecorder = useAudioRecorder({
    preferWavConversion: true,
    onRecordingAutoStopped: (result, reason) => {
      const targetIq = recordingTargetIqIdRef.current;
      if (targetIq && isMountedRef.current) {
        storeRecordedAudioForQuestion(targetIq, result, reason);
      }
    },
  });
  const speech = useSpeechRecognition();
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

  // Start timer on mount & clean up all hardware/object URLs on unmount
  useEffect(() => {
    isMountedRef.current = true;
    timer.start();
    return () => {
      isMountedRef.current = false;
      timer.stop();
      camera.stopCamera();
      microphone.stopMicrophone();
      audioRecorder.cancelRecording();
      speech.stopListening();
      revokeAllPreviewUrls();
      gesture.clearTelemetrySamples();
      headPose.clearTelemetrySamples();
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

  const activeLiveItem = isLiveMode ? liveQueue[liveQueue.length - 1] : undefined;
  const mockQuestion = questions[currentIndex] || questions[0];

  const activeQuestionId = isLiveMode
    ? activeLiveItem?.interview_question_id || activeLiveItem?.question.id || ''
    : mockQuestion.id;
  const activeQuestionText = isLiveMode
    ? activeLiveItem?.question.question_text || ''
    : mockQuestion.question;
  const activeQuestionHint = isLiveMode ? '' : mockQuestion.hint;
  const activeQuestionCategory = isLiveMode
    ? activeLiveItem?.question.category || config.category
    : mockQuestion.category;
  const activeQuestionDifficulty = isLiveMode
    ? activeLiveItem?.question.difficulty || config.difficulty
    : mockQuestion.difficulty;
  const activeSuggestedSeconds = isLiveMode
    ? activeLiveItem?.question.expected_duration_seconds || 180
    : mockQuestion.suggestedDurationSeconds;
  const totalQuestionsCount = isLiveMode
    ? activeLiveItem?.total_questions || config.questionCount
    : questions.length;
  const activeOrderNumber = isLiveMode
    ? activeLiveItem?.order_index || liveQueue.length
    : currentIndex + 1;
  const isLastQuestion = isLiveMode
    ? Boolean(activeLiveItem?.is_last_question || activeOrderNumber >= totalQuestionsCount)
    : currentIndex === questions.length - 1;

  // Warn before tab close / browser refresh when live recording or unuploaded local audio exists
  const hasAnyUnuploadedAudio =
    isLiveMode &&
    (audioRecorder.status === 'recording' ||
      Object.values(audioStatesByIqId).some((st) => Boolean(st.localBlob && !st.recording)));

  useEffect(() => {
    if (!hasAnyUnuploadedAudio) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasAnyUnuploadedAudio]);

  // Load existing answer when active question changes
  useEffect(() => {
    const existing = answers[activeQuestionId]?.text || '';
    setCurrentText(existing);
    textBeforeDictationRef.current = existing;
    setShowHint(false);
    setLiveActionError(null);
    setUnuploadedAdvancePromptIqId(null);
    speech.resetTranscript();
    setIsDictating(false);
    questionStartTimeRef.current = timer.seconds;
  }, [activeQuestionId]);

  // Handle Speech-to-text transcript append while strictly preserving manually typed text
  useEffect(() => {
    if (isDictating && speech.transcript) {
      const base = textBeforeDictationRef.current.trim();
      const combined = base ? `${base} ${speech.transcript}` : speech.transcript;
      setCurrentText(combined);
    }
  }, [speech.transcript, isDictating]);

  // Save answer to volatile state with actual elapsed seconds
  const buildUpdatedAnswersMap = useCallback(
    (
      prev: Record<string, StoredAnswerEntry>,
      qId: string,
      text: string,
      method: 'manual' | 'speech',
    ): Record<string, StoredAnswerEntry> => {
      const elapsedOnQuestion = Math.max(1, timer.seconds - questionStartTimeRef.current);
      return {
        ...prev,
        [qId]: {
          text,
          timeSeconds: (prev[qId]?.timeSeconds || 0) + elapsedOnQuestion,
          inputMethod: method,
          questionText: activeQuestionText,
          category: activeQuestionCategory,
          difficulty: activeQuestionDifficulty,
        },
      };
    },
    [timer.seconds, activeQuestionText, activeQuestionCategory, activeQuestionDifficulty],
  );

  const saveCurrentAnswer = (method: 'manual' | 'speech' = 'manual') => {
    setAnswers((prev) => buildUpdatedAnswersMap(prev, activeQuestionId, currentText, method));
    questionStartTimeRef.current = timer.seconds;
  };

  /**
   * Evaluates a live text answer at most once per unique (interview_question_id, trimmed text).
   * Reuses cached audio evaluations when no modified text diverges from the evaluated transcript.
   */
  const ensureLiveQuestionEvaluated = useCallback(
    async (iqId: string, rawText: string): Promise<AnswerEvaluationResponse | null> => {
      const trimmed = rawText.trim();
      if (!trimmed || !isLiveMode || !interviewId) {
        return null;
      }

      const cached = liveEvalCacheRef.current[iqId];
      if (cached) {
        if (cached.evaluatedText === trimmed) {
          return cached.evaluation;
        }
        if (cached.answerSource === 'audio_transcript') {
          const audioSt = audioStatesRef.current[iqId];
          const syncedTranscript = (
            audioSt?.transcript?.transcription ??
            audioSt?.speechReport?.transcription ??
            ''
          ).trim();
          if (syncedTranscript && trimmed === syncedTranscript) {
            liveEvalCacheRef.current[iqId] = {
              ...cached,
              evaluatedText: trimmed,
            };
            return cached.evaluation;
          }
        }
      }

      const evaluation = await submitTextAnswerEvaluation({
        interview_id: interviewId,
        interview_question_id: iqId,
        answer_text: trimmed,
        re_evaluate: Boolean(cached),
      });

      liveEvalCacheRef.current[iqId] = {
        evaluatedText: trimmed,
        answerSource: 'text',
        evaluation,
      };
      if (isMountedRef.current) {
        setEvaluationsByIqId((prev) => ({
          ...prev,
          [iqId]: evaluation,
        }));
      }

      return evaluation;
    },
    [isLiveMode, interviewId],
  );

  const discardLocalAudioForQuestion = useCallback(
    (iqId: string) => {
      const st = audioStatesRef.current[iqId];
      if (st?.previewUrl) {
        revokePreviewUrl(st.previewUrl);
      }
      setUnuploadedAdvancePromptIqId((prev) => (prev === iqId ? null : prev));
      setAudioStatesByIqId((prev) => {
        const next = { ...prev };
        delete next[iqId];
        return next;
      });
    },
    [revokePreviewUrl],
  );

  const fetchTranscriptAndApplyReport = useCallback(
    async (
      iqId: string,
      recordingId: SessionUuid,
      report: Awaited<ReturnType<typeof analyzeAudioRecording>>,
    ) => {
      let transcriptResp = null;
      try {
        transcriptResp = await getAudioTranscript(recordingId, { timeoutMs: 15000 });
      } catch {
        // Transcript endpoint may return 404 when transcription failed or is pending
        transcriptResp = null;
      }

      if (!isMountedRef.current) return;

      const isCompleted = report.processing_status === 'completed';
      if (isCompleted) {
        const existingPreview = audioStatesRef.current[iqId]?.previewUrl;
        revokePreviewUrl(existingPreview);
      }

      setAudioStatesByIqId((prev) => {
        const current = prev[iqId];
        if (!current) return prev;
        return {
          ...prev,
          [iqId]: {
            ...current,
            phase: isCompleted ? 'analyzed' : 'uploaded',
            localBlob: isCompleted ? null : current.localBlob,
            previewUrl: isCompleted ? null : current.previewUrl,
            recording: current.recording
              ? {
                  ...current.recording,
                  processing_status: report.processing_status,
                  has_analysis: true,
                  error_message: report.error_message,
                }
              : current.recording,
            speechReport: report,
            transcript: transcriptResp ?? current.transcript,
            error: isCompleted
              ? null
              : report.error_message ?? 'Speech analysis completed with incomplete status.',
          },
        };
      });
    },
    [revokePreviewUrl],
  );

  const runAnalysisForRecording = useCallback(
    async (iqId: string, recordingId: SessionUuid) => {
      setAudioStatesByIqId((prev) => {
        const current = prev[iqId];
        if (!current) return prev;
        return {
          ...prev,
          [iqId]: {
            ...current,
            phase: 'analyzing',
            error: null,
          },
        };
      });

      try {
        const report = await analyzeAudioRecording(recordingId, { timeoutMs: 120000 });
        await fetchTranscriptAndApplyReport(iqId, recordingId, report);
      } catch (error) {
        if (!isMountedRef.current) return;
        const normalized = toNormalizedApiError(error);
        if (error instanceof ApiClientError && normalized.kind === 'timeout_error') {
          // Run one bounded status check before requiring manual user action
          try {
            const latestRec = await getAudioRecording(recordingId, { timeoutMs: 15000 });
            if (!isMountedRef.current) return;
            if (latestRec.has_analysis || latestRec.processing_status === 'completed') {
              const report = await getAudioSpeechReport(recordingId, { timeoutMs: 20000 });
              await fetchTranscriptAndApplyReport(iqId, recordingId, report);
              return;
            }
            setAudioStatesByIqId((prev) => {
              const current = prev[iqId];
              if (!current) return prev;
              return {
                ...prev,
                [iqId]: {
                  ...current,
                  phase: 'analysis_uncertain',
                  recording: latestRec,
                  error:
                    latestRec.processing_status === 'processing'
                      ? 'Speech analysis is still running on the backend (first-run Whisper download/CPU transcription can take up to 2 minutes). Click "Check Analysis Status" shortly.'
                      : 'Analysis timed out before completing. Check status before retrying.',
                },
              };
            });
          } catch {
            if (!isMountedRef.current) return;
            setAudioStatesByIqId((prev) => {
              const current = prev[iqId];
              if (!current) return prev;
              return {
                ...prev,
                [iqId]: {
                  ...current,
                  phase: 'analysis_uncertain',
                  error:
                    'Speech analysis request timed out. Check status before triggering another analysis run.',
                },
              };
            });
          }
          return;
        }

        setAudioStatesByIqId((prev) => {
          const current = prev[iqId];
          if (!current) return prev;
          return {
            ...prev,
            [iqId]: {
              ...current,
              phase: 'uploaded',
              error: normalized.message,
            },
          };
        });
      }
    },
    [fetchTranscriptAndApplyReport],
  );

  const handleUploadAndAnalyzeAudio = useCallback(
    async (iqId: string) => {
      if (!isLiveMode || !interviewId || !iqId) return;
      const current = audioStatesRef.current[iqId];
      if (!current?.localBlob) return;

      if (current.recording) {
        await runAnalysisForRecording(iqId, current.recording.id);
        return;
      }

      setAudioStatesByIqId((prev) => {
        const st = prev[iqId];
        if (!st) return prev;
        return {
          ...prev,
          [iqId]: {
            ...st,
            phase: 'uploading',
            error: null,
          },
        };
      });

      try {
        const uploaded = await uploadAudioRecording(
          {
            interview_id: interviewId,
            interview_question_id: iqId,
            file: current.localBlob,
            filename: current.fileName,
          },
          { timeoutMs: 30000 },
        );

        if (!isMountedRef.current) return;
        setUnuploadedAdvancePromptIqId((prev) => (prev === iqId ? null : prev));
        setAudioStatesByIqId((prev) => {
          const st = prev[iqId];
          if (!st) return prev;
          return {
            ...prev,
            [iqId]: {
              ...st,
              recording: uploaded,
              phase: 'uploaded',
              error: null,
            },
          };
        });

        await runAnalysisForRecording(iqId, uploaded.id);
      } catch (error) {
        if (!isMountedRef.current) return;
        const normalized = toNormalizedApiError(error);
        const isTimeout =
          error instanceof ApiClientError && normalized.kind === 'timeout_error';
        setAudioStatesByIqId((prev) => {
          const st = prev[iqId];
          if (!st) return prev;
          return {
            ...prev,
            [iqId]: {
              ...st,
              phase: isTimeout ? 'upload_uncertain' : 'error',
              error: isTimeout
                ? 'Upload timed out before confirmation was received. The backend may have already stored this file; retrying could create a duplicate recording.'
                : normalized.message,
            },
          };
        });
      }
    },
    [interviewId, isLiveMode, runAnalysisForRecording],
  );

  const handleCheckAudioStatus = useCallback(
    async (iqId: string) => {
      const current = audioStatesRef.current[iqId];
      if (!current?.recording) return;
      const recordingId = current.recording.id;

      setAudioStatesByIqId((prev) => {
        const st = prev[iqId];
        if (!st) return prev;
        return {
          ...prev,
          [iqId]: {
            ...st,
            phase: 'analyzing',
            error: null,
          },
        };
      });

      try {
        const latestRec = await getAudioRecording(recordingId, { timeoutMs: 15000 });
        if (!isMountedRef.current) return;

        if (latestRec.has_analysis || latestRec.processing_status === 'completed') {
          const report = await getAudioSpeechReport(recordingId, { timeoutMs: 20000 });
          await fetchTranscriptAndApplyReport(iqId, recordingId, report);
          return;
        }

        setAudioStatesByIqId((prev) => {
          const st = prev[iqId];
          if (!st) return prev;
          return {
            ...prev,
            [iqId]: {
              ...st,
              recording: latestRec,
              phase:
                latestRec.processing_status === 'processing'
                  ? 'analysis_uncertain'
                  : 'uploaded',
              error:
                latestRec.processing_status === 'processing'
                  ? 'Backend is still processing speech analysis. Please check status again in a few seconds.'
                  : latestRec.error_message ?? 'Analysis has not completed yet.',
            },
          };
        });
      } catch (error) {
        if (!isMountedRef.current) return;
        setAudioStatesByIqId((prev) => {
          const st = prev[iqId];
          if (!st) return prev;
          return {
            ...prev,
            [iqId]: {
              ...st,
              phase: 'analysis_uncertain',
              error: toNormalizedApiError(error).message,
            },
          };
        });
      }
    },
    [fetchTranscriptAndApplyReport],
  );

  const handleEvaluateAudioRecording = useCallback(
    async (iqId: string) => {
      if (!isLiveMode || !interviewId || isTransitioningRef.current) return;
      const st = audioStatesRef.current[iqId];
      if (!st?.recording) return;

      const existingCache = liveEvalCacheRef.current[iqId];
      if (
        existingCache &&
        existingCache.answerSource === 'audio_transcript' &&
        existingCache.recordingId === st.recording.id
      ) {
        return;
      }

      isTransitioningRef.current = true;
      setAudioStatesByIqId((prev) => {
        const cur = prev[iqId];
        if (!cur) return prev;
        return {
          ...prev,
          [iqId]: {
            ...cur,
            isEvaluatingAudio: true,
            audioEvalError: null,
          },
        };
      });

      try {
        const evaluation = await submitAudioAnswerEvaluation(st.recording.id, {
          interview_question_id: iqId,
          re_evaluate: Boolean(existingCache),
        });

        liveEvalCacheRef.current[iqId] = {
          evaluatedText: iqId === activeQuestionId ? currentText.trim() : existingCache?.evaluatedText ?? '',
          answerSource: 'audio_transcript',
          recordingId: st.recording.id,
          evaluation,
        };

        if (isMountedRef.current) {
          setEvaluationsByIqId((prev) => ({
            ...prev,
            [iqId]: evaluation,
          }));
          setAudioStatesByIqId((prev) => {
            const cur = prev[iqId];
            if (!cur) return prev;
            return {
              ...prev,
              [iqId]: {
                ...cur,
                isEvaluatingAudio: false,
                audioEvalError: null,
              },
            };
          });
        }
      } catch (error) {
        if (!isMountedRef.current) return;
        const normalized = toNormalizedApiError(error);
        setAudioStatesByIqId((prev) => {
          const cur = prev[iqId];
          if (!cur) return prev;
          return {
            ...prev,
            [iqId]: {
              ...cur,
              isEvaluatingAudio: false,
              audioEvalError: normalized.message,
            },
          };
        });
      } finally {
        isTransitioningRef.current = false;
      }
    },
    [activeQuestionId, currentText, interviewId, isLiveMode],
  );

  const compileSessionAnswers = useCallback(
    (snapshotMap: Record<string, StoredAnswerEntry>): QuestionAnswer[] => {
      if (isLiveMode) {
        return liveQueue.map((item) => {
          const iqId = item.interview_question_id || item.question.id;
          const entry = snapshotMap[iqId];
          const text = iqId === activeQuestionId ? currentText : entry?.text || '';
          const trimmedText = text.trim();
          const typedWords = trimmedText ? trimmedText.split(/\s+/).length : 0;
          const cachedEval = liveEvalCacheRef.current[iqId]?.evaluation;
          const audioSpeech = audioStatesRef.current[iqId]?.speechReport ?? undefined;
          const hasCompletedSpeechWords =
            trimmedText.length === 0 &&
            audioSpeech?.processing_status === 'completed' &&
            audioSpeech.word_count !== null &&
            audioSpeech.word_count !== undefined &&
            Number.isFinite(audioSpeech.word_count);

          const words =
            trimmedText.length > 0
              ? typedWords
              : hasCompletedSpeechWords
              ? (audioSpeech.word_count as number)
              : 0;
          const wordCountSource: QuestionAnswer['wordCountSource'] =
            trimmedText.length > 0 ? 'typed' : hasCompletedSpeechWords ? 'audio' : 'none';

          return {
            questionId: iqId,
            questionText: item.question.question_text,
            answerText: text,
            timeSpentSeconds: entry?.timeSeconds || 1,
            inputMethod:
              entry?.inputMethod ||
              (isDictating && iqId === activeQuestionId ? 'speech' : 'manual'),
            wordCount: words,
            wordCountSource,
            evaluation: cachedEval,
            speechReport: audioSpeech,
            category: item.question.category,
            difficulty: item.question.difficulty,
          };
        });
      }

      const currentElapsed = Math.max(1, timer.seconds - questionStartTimeRef.current);
      return questions.map((q) => {
        const entry = snapshotMap[q.id];
        const text = q.id === mockQuestion.id ? currentText : entry?.text || '';
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        const timeSpent =
          q.id === mockQuestion.id
            ? (entry?.timeSeconds || 0) + currentElapsed
            : entry?.timeSeconds ?? 0;

        return {
          questionId: q.id,
          questionText: q.question,
          answerText: text,
          timeSpentSeconds: timeSpent,
          inputMethod: entry?.inputMethod || (isDictating ? 'speech' : 'manual'),
          wordCount: words,
          wordCountSource: words > 0 ? 'typed' : 'none',
        };
      });
    },
    [isLiveMode, liveQueue, activeQuestionId, currentText, isDictating, timer.seconds, questions, mockQuestion.id],
  );

  const attemptBackendFinalize = useCallback(async () => {
    const pending = pendingFinalizeRef.current;
    if (!pending || !interviewId) return;

    setIsFinalizing(true);
    setCompletionError(null);
    const warnings: string[] = [];

    if (!pending.finalAnswerEvaluated) {
      if (pending.finalQuestionId && pending.finalAnswerText.trim().length > 0) {
        try {
          const evalRes = await ensureLiveQuestionEvaluated(
            pending.finalQuestionId,
            pending.finalAnswerText,
          );
          if (evalRes) {
            pending.summary = {
              ...pending.summary,
              answers: pending.summary.answers.map((ans) =>
                ans.questionId === pending.finalQuestionId
                  ? { ...ans, evaluation: evalRes }
                  : ans,
              ),
            };
          }
          pending.finalAnswerEvaluated = true;
        } catch (error) {
          const normalized = toNormalizedApiError(error);
          if (isMountedRef.current) {
            setCompletionError(`Final answer evaluation failed: ${normalized.message}`);
            setIsFinalizing(false);
          }
          return;
        }
      } else {
        pending.finalAnswerEvaluated = true;
      }
    }

    if (!pending.interviewCompleted) {
      try {
        await completeInterview(interviewId);
        pending.interviewCompleted = true;
      } catch (error) {
        const normalized = toNormalizedApiError(error);
        if (isMountedRef.current) {
          setCompletionError(`Backend interview completion failed: ${normalized.message}`);
          setIsFinalizing(false);
        }
        return;
      }
    }

    if (!pending.headSubmitted && pending.headSamples.length > 0) {
      try {
        await submitInterviewHeadOrientation(interviewId, {
          source: 'mediapipe_face_landmarker',
          samples: pending.headSamples,
        });
        pending.headSubmitted = true;
      } catch (error) {
        const normalized = toNormalizedApiError(error);
        warnings.push(`Head-orientation telemetry upload failed: ${normalized.message}`);
      }
    }

    if (!pending.gestureSubmitted && pending.gestureSamples.length > 0) {
      try {
        await submitInterviewGestures(interviewId, {
          source: 'mediapipe_hands',
          samples: pending.gestureSamples,
        });
        pending.gestureSubmitted = true;
      } catch (error) {
        const normalized = toNormalizedApiError(error);
        warnings.push(`Gesture telemetry upload failed: ${normalized.message}`);
      }
    }

    try {
      pending.latestReport = await getInterviewReport(interviewId);
    } catch (error) {
      const normalized = toNormalizedApiError(error);
      if (isMountedRef.current) {
        setTelemetryWarnings(warnings);
        setCompletionError(`Could not retrieve interview report: ${normalized.message}`);
        setIsFinalizing(false);
      }
      return;
    }

    if (warnings.length > 0) {
      if (isMountedRef.current) {
        setTelemetryWarnings(warnings);
        setPreservedSummary({
          ...pending.summary,
          backendReport: pending.latestReport ?? undefined,
          backendSyncWarnings: warnings,
        });
        setIsFinalizing(false);
      }
      return;
    }

    const finalSummary: InterviewSessionSummary = {
      ...pending.summary,
      backendReport: pending.latestReport ?? undefined,
    };
    pendingFinalizeRef.current = null;
    if (isMountedRef.current) {
      setIsFinalizing(false);
      setExitModalOpen(false);
    }
    onComplete(finalSummary);
  }, [interviewId, ensureLiveQuestionEvaluated, onComplete]);

  const finalizeSession = useCallback(
    (opts?: {
      alreadyCompletedOnBackend?: boolean;
      finalEvaluatedOverride?: boolean;
      answersSnapshot?: Record<string, StoredAnswerEntry>;
    }) => {
      if (pendingFinalizeRef.current) {
        void attemptBackendFinalize();
        return;
      }

      timer.stop();
      camera.stopCamera();
      microphone.stopMicrophone();
      audioRecorder.cancelRecording();
      speech.stopListening();
      revokeAllPreviewUrls();
      const gestureSummary = gesture.getSummary();
      const headOrientationSummary = headPose.getSummary();
      const headSamples = isLiveMode ? headPose.consumeTelemetrySamples() : [];
      const gestureSamples = isLiveMode ? gesture.consumeTelemetrySamples() : [];
      gesture.disposeRecognizer();
      headPose.disposeLandmarker();

      const snapshotMap = opts?.answersSnapshot ?? answers;
      const compiledAnswers = compileSessionAnswers(snapshotMap);

      const baseSummary: InterviewSessionSummary = {
        candidateName: config.candidateName,
        category: config.category,
        difficulty: config.difficulty,
        totalTimeSeconds: timer.seconds,
        questionsTotal: totalQuestionsCount,
        questionsAnswered: compiledAnswers.filter(
          (a) =>
            a.answerText.trim().length > 0 ||
            a.evaluation?.answer_source === 'audio_transcript' ||
            Boolean(a.speechReport),
        ).length,
        answers: compiledAnswers,
        gestureSummary,
        headOrientationSummary,
        completedAt: new Date().toISOString(),
        liveMode: isLiveMode,
        interviewId,
      };

      if (!isLiveMode || !interviewId) {
        setExitModalOpen(false);
        onComplete(baseSummary);
        return;
      }

      const activeCache = activeQuestionId ? liveEvalCacheRef.current[activeQuestionId] : undefined;
      const alreadyHasValidEval = Boolean(
        opts?.finalEvaluatedOverride ||
          opts?.alreadyCompletedOnBackend ||
          (activeCache &&
            (!currentText.trim() ||
              activeCache.evaluatedText === currentText.trim() ||
              (activeCache.answerSource === 'audio_transcript' &&
                currentText.trim() ===
                  (
                    audioStatesRef.current[activeQuestionId]?.transcript?.transcription ??
                    audioStatesRef.current[activeQuestionId]?.speechReport?.transcription ??
                    ''
                  ).trim()))),
      );

      pendingFinalizeRef.current = {
        summary: baseSummary,
        finalQuestionId: activeQuestionId || null,
        finalAnswerText: currentText,
        headSamples,
        gestureSamples,
        finalAnswerEvaluated: alreadyHasValidEval,
        interviewCompleted: Boolean(opts?.alreadyCompletedOnBackend),
        headSubmitted: false,
        gestureSubmitted: false,
        latestReport: null,
      };
      setPreservedSummary(baseSummary);
      setExitModalOpen(true);
      void attemptBackendFinalize();
    },
    [
      attemptBackendFinalize,
      timer,
      camera,
      microphone,
      audioRecorder,
      speech,
      revokeAllPreviewUrls,
      gesture,
      headPose,
      isLiveMode,
      answers,
      compileSessionAnswers,
      config.candidateName,
      config.category,
      config.difficulty,
      totalQuestionsCount,
      interviewId,
      onComplete,
      activeQuestionId,
      currentText,
    ],
  );

  const handlePreviewEvaluation = async () => {
    if (!isLiveMode || !interviewId || !activeQuestionId || isTransitioningRef.current) {
      return;
    }
    if (!currentText.trim()) {
      setLiveActionError('Enter or dictate a response before requesting answer feedback.');
      return;
    }

    isTransitioningRef.current = true;
    setIsEvaluating(true);
    setLiveActionError(null);
    try {
      await ensureLiveQuestionEvaluated(activeQuestionId, currentText);
    } catch (error) {
      setLiveActionError(toNormalizedApiError(error).message);
    } finally {
      isTransitioningRef.current = false;
      if (isMountedRef.current) {
        setIsEvaluating(false);
      }
    }
  };

  const handleNext = async (skipUnuploadedConfirm = false) => {
    if (isLiveMode) {
      const currentAudioState = activeQuestionId ? audioStatesRef.current[activeQuestionId] : undefined;
      const audioRecordingBusy =
        audioRecorder.status === 'recording' ||
        audioRecorder.status === 'requesting' ||
        audioRecorder.status === 'converting';
      const audioNetworkBusy =
        currentAudioState?.phase === 'uploading' ||
        currentAudioState?.phase === 'analyzing' ||
        Boolean(currentAudioState?.isEvaluatingAudio);

      if (!interviewId || !activeQuestionId || isTransitioningRef.current || audioRecordingBusy || audioNetworkBusy) {
        return;
      }

      const hasUnuploadedLocal = Boolean(
        currentAudioState?.localBlob && !currentAudioState?.recording,
      );
      if (hasUnuploadedLocal && !skipUnuploadedConfirm) {
        setUnuploadedAdvancePromptIqId(activeQuestionId);
        return;
      }
      if (hasUnuploadedLocal && skipUnuploadedConfirm) {
        discardLocalAudioForQuestion(activeQuestionId);
      }

      isTransitioningRef.current = true;
      setIsAdvancing(true);
      setLiveActionError(null);
      setUnuploadedAdvancePromptIqId(null);

      const method: 'manual' | 'speech' = isDictating ? 'speech' : 'manual';
      if (isDictating) {
        speech.stopListening();
        setIsDictating(false);
      }

      const updatedAnswersSnapshot = buildUpdatedAnswersMap(
        answers,
        activeQuestionId,
        currentText,
        method,
      );
      setAnswers(updatedAnswersSnapshot);
      questionStartTimeRef.current = timer.seconds;

      try {
        let evaluationScore: number | null =
          liveEvalCacheRef.current[activeQuestionId]?.evaluation.overall_score ?? null;
        if (currentText.trim().length > 0) {
          const evalRes = await ensureLiveQuestionEvaluated(activeQuestionId, currentText);
          evaluationScore = evalRes ? evalRes.overall_score : evaluationScore;
        }

        const nextResp = await getNextAdaptiveQuestion(interviewId, {
          previous_answer_score: evaluationScore,
        });

        if ('completed' in nextResp && nextResp.completed) {
          isTransitioningRef.current = false;
          if (isMountedRef.current) {
            setIsAdvancing(false);
          }
          finalizeSession({
            alreadyCompletedOnBackend: true,
            finalEvaluatedOverride: true,
            answersSnapshot: updatedAnswersSnapshot,
          });
          return;
        }

        const nextDetail = nextResp as ActiveQuestionDetailResponse;
        if (isMountedRef.current) {
          setLiveQueue((prev) => [...prev, nextDetail]);
        }
      } catch (error) {
        const normalized = toNormalizedApiError(error);
        if (isMountedRef.current) {
          setLiveActionError(normalized.message);
        }
      } finally {
        isTransitioningRef.current = false;
        if (isMountedRef.current) {
          setIsAdvancing(false);
        }
      }
      return;
    }

    // Mock Mode path unchanged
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
    if (isLiveMode) return;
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

  const handleCancelSession = async () => {
    timer.stop();
    camera.stopCamera();
    microphone.stopMicrophone();
    audioRecorder.cancelRecording();
    speech.stopListening();
    revokeAllPreviewUrls();
    gesture.clearTelemetrySamples();
    headPose.clearTelemetrySamples();
    gesture.disposeRecognizer();
    headPose.disposeLandmarker();

    if (isLiveMode && interviewId) {
      setIsAbandoning(true);
      try {
        await abandonInterview(interviewId);
      } catch {
        // Ignore transient network errors when exiting intentionally.
      } finally {
        if (isMountedRef.current) {
          setIsAbandoning(false);
        }
      }
    }

    onCancel();
  };

  const handleUsePreservedLocalSummary = () => {
    const pending = pendingFinalizeRef.current;
    const base = pending?.summary ?? preservedSummary;
    if (!base) return;

    const warnings = [...telemetryWarnings];
    if (completionError) {
      warnings.push(
        `Backend interview completion did not finish (${completionError}); displaying preserved local responses.`,
      );
    }

    pendingFinalizeRef.current = null;
    setExitModalOpen(false);
    onComplete({
      ...base,
      backendReport: pending?.latestReport ?? base.backendReport,
      backendSyncWarnings: warnings.length > 0 ? warnings : undefined,
    });
  };

  const handleCloseExitModal = useCallback(() => {
    if (!isFinalizing && !isAbandoning && !preservedSummary) {
      setExitModalOpen(false);
    }
  }, [isFinalizing, isAbandoning, preservedSummary]);

  const currentWords = currentText.trim() ? currentText.trim().split(/\s+/).length : 0;
  const questionProgressPercent = Math.round((activeOrderNumber / totalQuestionsCount) * 100);
  const currentEvaluation = evaluationsByIqId[activeQuestionId];
  const activeAudioState = activeQuestionId ? audioStatesByIqId[activeQuestionId] : undefined;
  const isAudioCaptureBusy =
    audioRecorder.status === 'recording' ||
    audioRecorder.status === 'requesting' ||
    audioRecorder.status === 'converting';
  const isAudioNetworkBusy =
    activeAudioState?.phase === 'uploading' ||
    activeAudioState?.phase === 'analyzing' ||
    Boolean(activeAudioState?.isEvaluatingAudio);
  const isAnyAudioBusy = isAudioCaptureBusy || isAudioNetworkBusy;
  const hasUnuploadedActiveAudio = Boolean(
    isLiveMode && activeAudioState?.localBlob && !activeAudioState?.recording,
  );
  const audioEvaluatedForActiveRecording = Boolean(
    activeQuestionId &&
      activeAudioState?.recording &&
      liveEvalCacheRef.current[activeQuestionId]?.answerSource === 'audio_transcript' &&
      liveEvalCacheRef.current[activeQuestionId]?.recordingId === activeAudioState.recording.id,
  );

  const handleCopyTranscriptToAnswer = (mode: 'append' | 'replace', transcriptText: string) => {
    const cleanTranscript = transcriptText.trim();
    if (!cleanTranscript) return;
    if (mode === 'replace' || !currentText.trim()) {
      setCurrentText(cleanTranscript);
      textBeforeDictationRef.current = cleanTranscript;
    } else {
      const combined = `${currentText.trim()} ${cleanTranscript}`;
      setCurrentText(combined);
      textBeforeDictationRef.current = combined;
    }
  };

  return (
    <div className="space-y-6 animate-fade-up max-w-6xl mx-auto">
      {/* Studio Header Bar */}
      <div className="rounded-xl bg-canvas border border-line shadow-card overflow-hidden">
        <div className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
            <Badge variant="default" size="md" className="tabular-nums">
              Question {activeOrderNumber} of {totalQuestionsCount}
            </Badge>
            {isLiveMode && (
              <Badge variant="success" size="sm" hasDot>
                Live Adaptive
              </Badge>
            )}
            <span className="text-xs text-ink-secondary capitalize">
              {activeQuestionCategory.replace('_', ' ')} • {activeQuestionDifficulty}
            </span>
          </div>

          {/* Center Timer */}
          <div className="flex items-center gap-2 bg-surface-subtle px-3.5 py-1.5 rounded-lg border border-line">
            <span
              className={`w-2 h-2 rounded-full ${
                timer.isPaused ? 'bg-[#D97706]' : 'bg-accent animate-pulse'
              }`}
              aria-hidden="true"
            />
            <span
              className="font-mono text-base font-bold text-ink tabular-nums"
              aria-label="Session Timer"
            >
              {timer.formattedTime}
            </span>
            <span className="text-[11px] text-ink-secondary uppercase tracking-wider ml-1">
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
                disabled={Boolean(preservedSummary)}
                leftIcon={<Play className="w-3.5 h-3.5 text-accent" />}
              >
                Resume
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
              disabled={isAdvancing || isEvaluating || isAudioNetworkBusy}
              className="text-[#B91C1C] hover:text-[#991B1B] hover:bg-[#FEF2F2]"
              leftIcon={<StopCircle className="w-3.5 h-3.5" />}
            >
              End Session
            </Button>
          </div>
        </div>

        {/* Animated Question Progress Bar */}
        <div
          className="h-1.5 w-full bg-surface-subtle border-t border-line"
          role="progressbar"
          aria-valuenow={questionProgressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Interview question progress"
        >
          <div
            className="h-full bg-accent transition-all duration-300 ease-out"
            style={{ width: `${questionProgressPercent}%` }}
          />
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Question Prompt & Answer Area (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Question Prompt Card */}
          <Card className="border-line shadow-card">
            <CardHeader className="pb-3">
              <div key={activeQuestionId} className="animate-slide-fade">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold tracking-wider uppercase text-accent-dark">
                      Active Interview Prompt
                    </span>
                    {!isLiveMode && activeQuestionCategory !== config.category && (
                      <Badge variant="neutral" size="sm">
                        Cross-Domain: {activeQuestionCategory.replace('_', ' ')}
                      </Badge>
                    )}
                    {(isLiveMode || activeQuestionDifficulty !== config.difficulty) && (
                      <Badge variant="neutral" size="sm">
                        Level: {activeQuestionDifficulty}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-ink-secondary tabular-nums">
                    Target: ~{activeSuggestedSeconds}s
                  </span>
                </div>
                <CardTitle className="text-lg text-ink mt-2 leading-snug">
                  {activeQuestionText}
                </CardTitle>
              </div>
            </CardHeader>

            {activeQuestionHint && (
              <CardContent className="pt-2">
                {showHint ? (
                  <div className="p-3 rounded-lg bg-surface-subtle border border-line text-xs text-ink space-y-1 animate-fade-in">
                    <div className="flex items-center justify-between font-semibold text-ink">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-accent" />
                        Answer Structuring Guidance
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowHint(false)}
                        className="text-ink-secondary hover:text-ink"
                      >
                        Hide
                      </button>
                    </div>
                    <p className="text-ink-secondary text-[11px] leading-relaxed">
                      {activeQuestionHint}
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="text-xs text-accent-dark hover:text-accent-darker flex items-center gap-1 font-medium transition-colors"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    Show structuring hints
                  </button>
                )}
              </CardContent>
            )}
          </Card>

          {/* Answer Capture Container */}
          <Card>
            <CardHeader className="py-3 px-5 border-b border-line flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-ink">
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
                      <Mic className="w-3.5 h-3.5 text-accent" />
                    )
                  }
                >
                  {isDictating ? 'Stop Voice Input' : 'Voice Dictation'}
                </Button>
              ) : (
                <span className="text-[10px] text-ink-secondary">
                  Web Speech API unavailable in this browser (Manual text only)
                </span>
              )}
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              {isDictating && (
                <div className="p-2.5 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-between text-xs text-accent-darker animate-fade-in">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-accent animate-ping" />
                    Listening in English (US)... Speak into your microphone.
                  </span>
                  <span className="text-[11px] text-accent-dark font-mono">
                    Native Browser Speech API
                  </span>
                </div>
              )}

              <Textarea
                rows={9}
                value={currentText}
                onChange={(e) => setCurrentText(e.target.value)}
                disabled={isAdvancing || isFinalizing}
                placeholder="Type your response here using the keyboard, or use Voice Dictation above..."
                className="font-normal leading-relaxed"
              />

              <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                <span>Keyboard manual entry is always supported as primary fallback.</span>
                <span>{currentText.length} characters</span>
              </div>

              {liveActionError && (
                <Alert variant="error" title="Synchronization error">
                  {liveActionError}
                </Alert>
              )}

              {isLiveMode && unuploadedAdvancePromptIqId === activeQuestionId && hasUnuploadedActiveAudio && (
                <Alert variant="warning" title="Unuploaded audio recording on this question">
                  <div className="space-y-2">
                    <p>
                      You recorded an audio answer for Question {activeOrderNumber} that has not been uploaded yet. Moving to the next question will discard this local recording.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setUnuploadedAdvancePromptIqId(null)}
                      >
                        Keep Recording Here
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void handleNext(true)}
                      >
                        Discard Audio &amp; Continue
                      </Button>
                    </div>
                  </div>
                </Alert>
              )}

              {isLiveMode && currentEvaluation && (
                <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-2 text-xs animate-fade-in">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      Backend Answer Evaluation
                    </span>
                    <Badge
                      variant={
                        currentEvaluation.overall_score >= 75
                          ? 'success'
                          : currentEvaluation.overall_score >= 50
                          ? 'info'
                          : 'warning'
                      }
                      size="sm"
                    >
                      Score: {currentEvaluation.overall_score.toFixed(1)} / 100
                    </Badge>
                  </div>
                  {currentEvaluation.summary && (
                    <p className="text-ink leading-relaxed">{currentEvaluation.summary}</p>
                  )}
                  {currentEvaluation.improvement_suggestions.length > 0 && (
                    <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
                      {currentEvaluation.improvement_suggestions.slice(0, 3).map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </CardContent>

            <CardFooter className="py-3 px-5 flex flex-wrap items-center justify-between gap-2 bg-surface-subtle/60">
              {isLiveMode ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handlePreviewEvaluation()}
                  isLoading={isEvaluating}
                  disabled={
                    isAdvancing ||
                    isEvaluating ||
                    isFinalizing ||
                    isAnyAudioBusy ||
                    !currentText.trim()
                  }
                  leftIcon={<Sparkles className="w-3.5 h-3.5 text-accent" />}
                >
                  {isEvaluating
                    ? 'Evaluating…'
                    : currentEvaluation
                    ? 'Re-check Answer Feedback'
                    : 'Evaluate Answer'}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrevious}
                  disabled={currentIndex === 0}
                  leftIcon={<ChevronLeft className="w-4 h-4" />}
                >
                  Previous
                </Button>
              )}

              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleNext()}
                isLoading={isAdvancing}
                disabled={isAdvancing || isEvaluating || isFinalizing || isAnyAudioBusy}
                rightIcon={
                  isLastQuestion ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )
                }
              >
                {isAdvancing
                  ? isLastQuestion
                    ? 'Submitting Final Answer…'
                    : 'Loading Next Question…'
                  : isLastQuestion
                  ? 'Finish Interview'
                  : 'Next Question'}
              </Button>
            </CardFooter>
          </Card>

          {/* Optional Per-Question Audio Recording & Speech Analysis (Authenticated Live Mode Only) */}
          {isLiveMode && interviewId && activeQuestionId && (
            <QuestionAudioRecorderPanel
              recorderStatus={audioRecorder.status}
              isSupported={audioRecorder.isSupported}
              recorderError={audioRecorder.error}
              recordingElapsedSeconds={audioRecorder.elapsedSeconds}
              recordingApproxBytes={audioRecorder.approxSizeBytes}
              maxDurationSeconds={audioRecorder.maxDurationSeconds}
              maxSizeBytes={audioRecorder.maxSizeBytes}
              audioState={activeAudioState}
              hasTypedAnswer={currentText.trim().length > 0}
              audioEvaluatedForRecording={audioEvaluatedForActiveRecording}
              busyAdvanceDisabled={isAdvancing || isEvaluating || isFinalizing}
              onStartRecording={() => {
                recordingTargetIqIdRef.current = activeQuestionId;
                void audioRecorder.startRecording(microphone.selectedDeviceId || undefined);
              }}
              onStopRecording={() => {
                const targetIq = recordingTargetIqIdRef.current || activeQuestionId;
                void audioRecorder.stopRecording().then((result) => {
                  if (result && targetIq && isMountedRef.current) {
                    storeRecordedAudioForQuestion(targetIq, result);
                  }
                });
              }}
              onCancelActiveRecording={() => {
                audioRecorder.cancelRecording();
              }}
              onDiscardLocal={() => {
                discardLocalAudioForQuestion(activeQuestionId);
              }}
              onUploadAndAnalyze={() => {
                void handleUploadAndAnalyzeAudio(activeQuestionId);
              }}
              onRetryAnalyzeOnly={() => {
                if (activeAudioState?.recording) {
                  void runAnalysisForRecording(activeQuestionId, activeAudioState.recording.id);
                }
              }}
              onCheckAnalysisStatus={() => {
                void handleCheckAudioStatus(activeQuestionId);
              }}
              onCopyTranscript={handleCopyTranscriptToAnswer}
              onEvaluateAudio={() => {
                void handleEvaluateAudioRecording(activeQuestionId);
              }}
            />
          )}
        </div>

        {/* Right Column: Hardware Feeds & Live Telemetry (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Webcam Viewfinder Card (Opt-in) */}
          <Card>
            <CardHeader className="py-3 px-4 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Video className="w-3.5 h-3.5 text-accent" />
                <span>Webcam Self-View</span>
              </div>
              <Badge variant={camera.status === 'active' ? 'success' : 'neutral'} size="sm">
                {camera.status === 'active' ? 'Live Mirror' : 'Inactive'}
              </Badge>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              <div className="aspect-video w-full rounded-lg bg-ink border border-line overflow-hidden flex items-center justify-center relative">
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
                  <div className="text-center p-4 text-white/60">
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
                    leftIcon={<Video className="w-3.5 h-3.5 text-accent" />}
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
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Volume2 className="w-3.5 h-3.5 text-accent" />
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
                  <div className="flex items-center justify-between text-[10px] text-ink-secondary">
                    <span>Input: {microphone.audioLevel > 5 ? 'Signal Detected' : 'Silent'}</span>
                    <span className="font-mono tabular-nums text-ink">{microphone.audioLevel}%</span>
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
                  leftIcon={<Mic className="w-3.5 h-3.5 text-accent" />}
                >
                  Enable Audio Input Meter
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Real-time Session Progress Card */}
          <Card>
            <CardHeader className="py-3 px-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Progress Checklist</span>
              {isLiveMode && (
                <span className="text-[10px] text-ink-secondary">Sequential Adaptive</span>
              )}
            </CardHeader>
            <CardContent className="p-4 space-y-2">
              {isLiveMode ? (
                Array.from({ length: totalQuestionsCount }, (_, idx) => {
                  const item = liveQueue[idx];
                  if (!item) {
                    return (
                      <div
                        key={`pending-${idx}`}
                        className="p-2 rounded-lg border border-line bg-surface-subtle/50 text-xs text-ink-secondary flex items-center justify-between"
                      >
                        <span className="truncate pr-2">
                          {idx + 1}. Next adaptive question (unlocked sequentially)
                        </span>
                        <Lock className="w-3.5 h-3.5 text-ink-secondary shrink-0" aria-hidden="true" />
                      </div>
                    );
                  }

                  const iqId = item.interview_question_id || item.question.id;
                  const isCurrent = iqId === activeQuestionId;
                  const isAnswered = Boolean(
                    answers[iqId]?.text?.trim() ||
                      evaluationsByIqId[iqId] ||
                      (isCurrent && currentText.trim()),
                  );

                  return (
                    <div
                      key={iqId}
                      className={`p-2 rounded-lg border text-xs flex items-center justify-between ${
                        isCurrent
                          ? 'bg-accent-tint border-accent-border text-ink font-semibold'
                          : 'bg-surface-subtle border-line text-ink'
                      }`}
                    >
                      <span className="truncate pr-2">
                        {idx + 1}. {item.question.question_text}
                      </span>
                      {isAnswered && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />
                      )}
                    </div>
                  );
                })
              ) : (
                questions.map((q, idx) => {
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
                      className={`p-2 rounded-lg border text-xs cursor-pointer transition-colors flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-ink ${
                        isCurrent
                          ? 'bg-accent-tint border-accent-border text-ink font-semibold'
                          : isAnswered
                          ? 'bg-surface-subtle border-line text-ink hover:bg-[#EBEDEF]'
                          : 'bg-canvas border-line text-ink-secondary hover:bg-surface-subtle'
                      }`}
                    >
                      <span className="truncate pr-2">
                        {idx + 1}. {q.question}
                      </span>
                      {isAnswered && <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0" />}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Modal to End Session Early or Retry Sync */}
      <Modal
        isOpen={exitModalOpen}
        onClose={handleCloseExitModal}
        title={
          preservedSummary
            ? 'Interview Sync Recovery'
            : 'End Interview Session?'
        }
        description={
          preservedSummary
            ? 'Your answers and local telemetry are safely preserved. Retry backend synchronization or continue with your preserved summary.'
            : 'Are you sure you want to end this interview session early? All typed answers so far will be preserved in your summary.'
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
                View Preserved Summary
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isFinalizing}
                onClick={() => void attemptBackendFinalize()}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                {isFinalizing ? 'Retrying Sync…' : 'Retry Failed Sync'}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCloseExitModal}
                disabled={isFinalizing || isAbandoning}
              >
                Resume Interview
              </Button>
              <Button
                variant="outline"
                size="sm"
                isLoading={isAbandoning}
                disabled={isFinalizing || isAbandoning}
                onClick={() => {
                  void handleCancelSession();
                }}
              >
                {isAbandoning ? 'Abandoning…' : 'Discard & Exit'}
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={isFinalizing}
                disabled={isFinalizing || isAbandoning || isAnyAudioBusy}
                onClick={() => {
                  finalizeSession();
                }}
              >
                {isFinalizing ? 'Completing…' : 'End and View Summary'}
              </Button>
            </>
          )
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-ink-secondary">
            You have answered{' '}
            {isLiveMode
              ? liveQueue.filter((item) => {
                  const iqId = item.interview_question_id || item.question.id;
                  const hasText =
                    iqId === activeQuestionId
                      ? currentText.trim().length > 0
                      : Boolean(answers[iqId]?.text?.trim());
                  return hasText || Boolean(evaluationsByIqId[iqId]) || Boolean(audioStatesByIqId[iqId]?.speechReport);
                }).length
              : Object.values(answers).filter((a) => a.text.trim()).length +
                (currentText.trim() ? 1 : 0)}{' '}
            of {totalQuestionsCount} questions.
          </p>

          {isLiveMode && isAnyAudioBusy && (
            <Alert variant="warning" title="Audio operation in progress">
              Wait for the active audio recording, upload, analysis, or evaluation to finish (or cancel recording) before concluding the interview.
            </Alert>
          )}

          {isLiveMode && hasUnuploadedActiveAudio && !isAnyAudioBusy && (
            <Alert variant="warning" title="Unuploaded audio recording">
              Your local audio recording for Question {activeOrderNumber} has not been uploaded yet and will be discarded if you end the session now.
            </Alert>
          )}

          {completionError && (
            <Alert variant="error" title="Synchronization error">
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
