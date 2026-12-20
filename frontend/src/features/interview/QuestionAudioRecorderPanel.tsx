import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Mic,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../components/common';
import type { AudioRecorderStatus } from '../../hooks/useAudioRecorder';
import type {
  AudioRecordingResponse,
  SpeechReportResponse,
  TranscriptResponse,
} from '../../types/api';
import type { HardwareError } from '../../types/hardware';
import { SpeechReportMetricsGrid } from '../reports/SpeechReportMetricsGrid';

export type QuestionAudioPhase =
  | 'idle'
  | 'ready_to_upload'
  | 'uploading'
  | 'upload_uncertain'
  | 'uploaded'
  | 'analyzing'
  | 'analysis_uncertain'
  | 'analyzed'
  | 'error';

export interface QuestionAudioState {
  phase: QuestionAudioPhase;
  localBlob: Blob | null;
  previewUrl: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  wasConvertedToWav: boolean;
  recording: AudioRecordingResponse | null;
  speechReport: SpeechReportResponse | null;
  transcript: TranscriptResponse | null;
  error: string | null;
  audioEvalError: string | null;
  isEvaluatingAudio: boolean;
}

export interface QuestionAudioRecorderPanelProps {
  recorderStatus: AudioRecorderStatus;
  isSupported: boolean;
  recorderError: HardwareError | null;
  recordingElapsedSeconds: number;
  recordingApproxBytes: number;
  maxDurationSeconds: number;
  maxSizeBytes: number;
  audioState?: QuestionAudioState;
  hasTypedAnswer: boolean;
  audioEvaluatedForRecording: boolean;
  busyAdvanceDisabled: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onCancelActiveRecording: () => void;
  onDiscardLocal: () => void;
  onUploadAndAnalyze: () => void;
  onRetryAnalyzeOnly: () => void;
  onCheckAnalysisStatus: () => void;
  onCopyTranscript: (mode: 'append' | 'replace', transcriptText: string) => void;
  onEvaluateAudio: () => void;
}

function formatClock(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function QuestionAudioRecorderPanel({
  recorderStatus,
  isSupported,
  recorderError,
  recordingElapsedSeconds,
  recordingApproxBytes,
  maxDurationSeconds,
  maxSizeBytes,
  audioState,
  hasTypedAnswer,
  audioEvaluatedForRecording,
  busyAdvanceDisabled,
  onStartRecording,
  onStopRecording,
  onCancelActiveRecording,
  onDiscardLocal,
  onUploadAndAnalyze,
  onRetryAnalyzeOnly,
  onCheckAnalysisStatus,
  onCopyTranscript,
  onEvaluateAudio,
}: QuestionAudioRecorderPanelProps) {
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false);

  const isRecordingHere = recorderStatus === 'recording';
  const isRequestingMic = recorderStatus === 'requesting';
  const isConverting = recorderStatus === 'converting';

  const phase = audioState?.phase ?? 'idle';
  const isUploading = phase === 'uploading';
  const isAnalyzing = phase === 'analyzing';
  const isEvaluatingAudio = Boolean(audioState?.isEvaluatingAudio);
  const isBusyNetwork = isUploading || isAnalyzing || isEvaluatingAudio;

  const hasLocalPreview = Boolean(audioState?.localBlob && audioState?.previewUrl);
  const exceedsSizeLimit = (audioState?.sizeBytes ?? 0) > maxSizeBytes;

  const resolvedTranscript =
    audioState?.transcript?.transcription ?? audioState?.speechReport?.transcription ?? null;
  const hasUsableTranscript = Boolean(
    resolvedTranscript &&
      resolvedTranscript.trim().length > 0 &&
      (audioState?.transcript?.transcription_status === 'completed' ||
        audioState?.speechReport?.processing_status === 'completed'),
  );

  const handleCopyClick = () => {
    if (!resolvedTranscript || !resolvedTranscript.trim()) return;
    if (!hasTypedAnswer) {
      onCopyTranscript('replace', resolvedTranscript);
      setConfirmOverwriteOpen(false);
      return;
    }
    setConfirmOverwriteOpen((prev) => !prev);
  };

  return (
    <Card className="border-line shadow-card">
      <CardHeader className="py-3 px-5 border-b border-line flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Mic className="w-4 h-4 text-accent" aria-hidden="true" />
          <CardTitle className="text-xs font-semibold text-ink">
            Optional Audio Answer Recording &amp; Speech Analysis
          </CardTitle>
          <Badge variant="info" size="sm">
            Live Backend Optional
          </Badge>
        </div>

        <Badge
          variant={
            isRecordingHere
              ? 'error'
              : phase === 'analyzed'
              ? 'success'
              : hasLocalPreview
              ? 'warning'
              : 'neutral'
          }
          size="sm"
          hasDot={isRecordingHere || phase === 'analyzed'}
        >
          {isRecordingHere
            ? 'Recording'
            : isRequestingMic
            ? 'Requesting Mic'
            : isConverting
            ? 'Encoding Audio'
            : isUploading
            ? 'Uploading'
            : isAnalyzing
            ? 'Analyzing'
            : phase === 'analyzed'
            ? 'Analyzed'
            : hasLocalPreview
            ? 'Local Preview Ready'
            : 'Idle'}
        </Badge>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-3.5 text-xs">
        {/* Unsupported browser notice */}
        {(!isSupported || recorderStatus === 'unsupported') && (
          <Alert variant="warning" title="Audio recording unavailable in this browser">
            {recorderError?.message ??
              'MediaRecorder or MediaDevices API is unavailable. Manual typing and dictation remain unaffected.'}
          </Alert>
        )}

        {/* Microphone / recorder error */}
        {recorderStatus === 'error' && recorderError && (
          <Alert variant="error" title={recorderError.message}>
            {recorderError.recoveryAction}
          </Alert>
        )}

        {/* Active Recording Controls */}
        {isRecordingHere && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#DC2626] animate-ping" aria-hidden="true" />
                REC
              </span>
              <span className="font-mono text-sm font-bold text-ink tabular-nums">
                {formatClock(recordingElapsedSeconds)} / {formatClock(maxDurationSeconds)}
              </span>
              <span className="text-[11px] text-ink-secondary tabular-nums">
                ~{formatBytes(recordingApproxBytes)} / 25 MB max
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onCancelActiveRecording}
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={onStopRecording}
                leftIcon={<Square className="w-3.5 h-3.5" />}
              >
                Stop Recording
              </Button>
            </div>
          </div>
        )}

        {/* Encoding / Converting feedback */}
        {(isRequestingMic || isConverting) && (
          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-ink flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent" aria-hidden="true" />
            <span>
              {isRequestingMic
                ? 'Waiting for explicit microphone permission...'
                : 'Finalizing local audio preview (converting to 16 kHz mono WAV when supported)...'}
            </span>
          </div>
        )}

        {/* Idle Start Recording CTA */}
        {!isRecordingHere &&
          !isRequestingMic &&
          !isConverting &&
          !hasLocalPreview &&
          !audioState?.recording && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-ink-secondary leading-relaxed max-w-xl">
                Record your spoken answer for this question to receive server transcription, speaking pace, filler-word, pause, and pitch metrics. Recordings stay local until you explicitly upload them.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={onStartRecording}
                disabled={!isSupported || busyAdvanceDisabled || isBusyNetwork}
                leftIcon={<Mic className="w-3.5 h-3.5 text-accent" />}
              >
                Record Audio Answer
              </Button>
            </div>
          )}

        {/* Local Audio Preview Ready Before Explicit Upload */}
        {!isRecordingHere && !isConverting && hasLocalPreview && audioState && !audioState.recording && (
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-ink">Local Recording Preview</span>
                <Badge variant="neutral" size="sm">
                  {audioState.wasConvertedToWav ? 'WAV 16kHz' : audioState.fileName}
                </Badge>
                <Badge variant="neutral" size="sm" className="tabular-nums">
                  {formatClock(audioState.durationSeconds)} · {formatBytes(audioState.sizeBytes)}
                </Badge>
              </div>
              <span className="text-[11px] text-[#B45309] font-medium">Not uploaded yet</span>
            </div>

            {audioState.previewUrl && (
              <audio
                controls
                src={audioState.previewUrl}
                className="w-full h-9"
                aria-label="Recorded answer audio preview"
              />
            )}

            {exceedsSizeLimit && (
              <Alert variant="error" title="Recording exceeds 25 MB limit">
                This recording ({formatBytes(audioState.sizeBytes)}) exceeds the backend 25 MB upload limit. Discard and record a shorter answer.
              </Alert>
            )}

            {phase === 'upload_uncertain' && (
              <Alert variant="warning" title="Upload confirmation timed out">
                {audioState.error ??
                  'The upload request timed out before confirmation returned. The backend may have already stored this file, so retrying upload could create a duplicate recording.'}
              </Alert>
            )}

            {phase === 'error' && audioState.error && (
              <Alert variant="error" title="Upload error">
                {audioState.error}
              </Alert>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onDiscardLocal}
                disabled={isBusyNetwork || busyAdvanceDisabled}
                className="text-ink-secondary hover:text-[#DC2626]"
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Discard Recording
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={onUploadAndAnalyze}
                isLoading={isUploading || isAnalyzing}
                disabled={exceedsSizeLimit || isBusyNetwork || busyAdvanceDisabled}
                leftIcon={<Upload className="w-3.5 h-3.5" />}
              >
                {isUploading
                  ? 'Uploading…'
                  : phase === 'upload_uncertain'
                  ? 'Retry Upload Anyway'
                  : 'Upload & Analyze Audio'}
              </Button>
            </div>
          </div>
        )}

        {/* Uploaded Recording Confirmed on Backend (Prevents Duplicate Uploads) */}
        {audioState?.recording && (
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                <span className="font-semibold text-ink">
                  Audio Uploaded ({audioState.recording.audio_format.toUpperCase()})
                </span>
                <Badge variant="neutral" size="sm" className="tabular-nums">
                  {formatBytes(audioState.recording.file_size_bytes)}
                </Badge>
              </div>
              <span className="text-[11px] text-ink-secondary font-mono">
                ID: {audioState.recording.id.slice(0, 8)}
              </span>
            </div>

            {isAnalyzing && (
              <div className="p-3 rounded-lg bg-accent-tint border border-accent-border text-accent-darker flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent shrink-0" aria-hidden="true" />
                <span>
                  Running server speech transcription &amp; acoustic analysis (first run may take up to ~1–2 minutes while loading the Whisper model)...
                </span>
              </div>
            )}

            {phase === 'analysis_uncertain' && (
              <Alert variant="warning" title="Speech analysis request timed out">
                <div className="space-y-2">
                  <p>
                    {audioState.error ??
                      'The backend may still be finishing Whisper transcription. Check status first before retrying analysis.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={onCheckAnalysisStatus}
                      disabled={isBusyNetwork || busyAdvanceDisabled}
                      leftIcon={<Search className="w-3.5 h-3.5" />}
                    >
                      Check Analysis Status
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={onRetryAnalyzeOnly}
                      disabled={isBusyNetwork || busyAdvanceDisabled}
                      leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    >
                      Retry Analysis
                    </Button>
                  </div>
                </div>
              </Alert>
            )}

            {(phase === 'uploaded' || phase === 'error') && (
              <Alert variant="error" title="Speech analysis did not complete">
                <div className="space-y-2">
                  <p>{audioState.error ?? audioState.recording.error_message ?? 'Analysis failed.'}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={onRetryAnalyzeOnly}
                      disabled={isBusyNetwork || busyAdvanceDisabled}
                      leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    >
                      Retry Analysis (No Re-Upload)
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={onCheckAnalysisStatus}
                      disabled={isBusyNetwork || busyAdvanceDisabled}
                      leftIcon={<Search className="w-3.5 h-3.5" />}
                    >
                      Check Status
                    </Button>
                  </div>
                </div>
              </Alert>
            )}

            {audioState.speechReport && (
              <div className="space-y-3 pt-1">
                <SpeechReportMetricsGrid
                  speech={audioState.speechReport}
                  transcriptOverride={resolvedTranscript}
                  showTranscript
                />

                {audioState.audioEvalError && (
                  <Alert variant="error" title="Audio evaluation failed">
                    {audioState.audioEvalError}
                  </Alert>
                )}

                {hasUsableTranscript && resolvedTranscript && (
                  <div className="space-y-2 pt-2 border-t border-line">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleCopyClick}
                          disabled={busyAdvanceDisabled || isEvaluatingAudio}
                          leftIcon={<ClipboardCopy className="w-3.5 h-3.5 text-ink" />}
                        >
                          Copy Transcript to Answer
                        </Button>

                        <Button
                          variant={audioEvaluatedForRecording ? 'secondary' : 'primary'}
                          size="sm"
                          isLoading={isEvaluatingAudio}
                          disabled={busyAdvanceDisabled || isEvaluatingAudio}
                          onClick={onEvaluateAudio}
                          leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                        >
                          {isEvaluatingAudio
                            ? 'Evaluating Audio…'
                            : audioEvaluatedForRecording
                            ? 'Audio Transcript Evaluated'
                            : 'Evaluate Recorded Transcript'}
                        </Button>
                      </div>

                      {!hasLocalPreview && (
                        <span className="text-[11px] text-ink-secondary">
                          Local preview blob released
                        </span>
                      )}
                    </div>

                    {confirmOverwriteOpen && hasTypedAnswer && (
                      <div className="p-3 rounded-lg bg-canvas border border-line-strong shadow-card flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-ink">
                          Your answer box already contains text. Choose how to insert the transcript:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              onCopyTranscript('append', resolvedTranscript);
                              setConfirmOverwriteOpen(false);
                            }}
                          >
                            Append
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              onCopyTranscript('replace', resolvedTranscript);
                              setConfirmOverwriteOpen(false);
                            }}
                          >
                            Replace
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmOverwriteOpen(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
