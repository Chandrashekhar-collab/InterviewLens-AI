import { Alert, Badge } from '../../components/common';
import type { SpeechReportResponse } from '../../types/api';
import { formatNumberValue, formatScoreOutOf100 } from './ScoreBar';

export interface SpeechReportMetricsGridProps {
  speech: SpeechReportResponse;
  transcriptOverride?: string | null;
  showTranscript?: boolean;
}

function getProcessingBadgeVariant(
  status: string,
): 'success' | 'info' | 'warning' | 'error' | 'neutral' {
  switch (status) {
    case 'completed':
      return 'success';
    case 'processing':
      return 'info';
    case 'failed':
      return 'error';
    case 'pending':
    default:
      return 'neutral';
  }
}

export function SpeechReportMetricsGrid({
  speech,
  transcriptOverride,
  showTranscript = false,
}: SpeechReportMetricsGridProps) {
  const fillerEntries = Object.entries(speech.filler_words_breakdown ?? {}).filter(
    ([, count]) => typeof count === 'number' && count > 0,
  );

  const pitchMeasured =
    speech.pitch_status === 'measured' &&
    speech.average_pitch_hz !== null &&
    Number.isFinite(speech.average_pitch_hz);

  const pitchFallbackLabel =
    speech.pitch_status === 'insufficient_voiced_segments'
      ? 'Insufficient voiced segments'
      : speech.pitch_status === 'unavailable'
      ? 'Unavailable'
      : 'Not measured';

  const resolvedTranscript =
    transcriptOverride !== undefined ? transcriptOverride : speech.transcription;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">Speech Delivery Analysis</span>
          <Badge variant={getProcessingBadgeVariant(speech.processing_status)} size="sm">
            {speech.processing_status}
          </Badge>
          {speech.detected_language ? (
            <Badge variant="neutral" size="sm">
              Language: {speech.detected_language}
            </Badge>
          ) : (
            <Badge variant="neutral" size="sm">
              Language: Not detected
            </Badge>
          )}
        </div>
      </div>

      {speech.error_message && (
        <Alert variant="error" title="Speech analysis error">
          {speech.error_message}
        </Alert>
      )}

      {/* Primary Pace & Fluency Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Words / Min</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {formatNumberValue(speech.words_per_minute, 1, 'Not measured', ' WPM')}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Word Count</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {speech.word_count !== null && speech.word_count !== undefined
              ? String(speech.word_count)
              : 'Not measured'}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Speaking Duration</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {formatNumberValue(speech.speaking_duration_seconds, 1, 'Not measured', 's')}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Fluency Score</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {speech.fluency_score !== null && speech.fluency_score !== undefined
              ? formatScoreOutOf100(speech.fluency_score)
              : 'Not assessed'}
          </span>
        </div>
      </div>

      {/* Pauses & Silence Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Pause Count</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {speech.pause_count !== null && speech.pause_count !== undefined
              ? String(speech.pause_count)
              : 'Not measured'}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Avg Pause</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {formatNumberValue(speech.average_pause_seconds, 2, 'Not measured', 's')}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Long Pauses (&ge;2s)</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {speech.long_pause_count !== null && speech.long_pause_count !== undefined
              ? String(speech.long_pause_count)
              : 'Not measured'}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-surface-subtle border border-line">
          <span className="text-[10px] uppercase text-ink-secondary block">Total Silence</span>
          <span className="font-semibold text-ink tabular-nums mt-0.5 block">
            {formatNumberValue(speech.total_silence_seconds, 1, 'Not measured', 's')}
          </span>
        </div>
      </div>

      {/* Filler Words & Acoustic Pitch */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div className="p-3 rounded-lg bg-surface-subtle border border-line space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-ink">Filler Words</span>
            <span className="font-mono text-[11px] text-ink tabular-nums">
              {speech.total_filler_words !== null && speech.total_filler_words !== undefined
                ? `${speech.total_filler_words} total`
                : 'Not measured'}
              {speech.filler_words_per_minute !== null &&
              speech.filler_words_per_minute !== undefined
                ? ` (${speech.filler_words_per_minute.toFixed(1)}/min)`
                : ''}
            </span>
          </div>
          {fillerEntries.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {fillerEntries.map(([word, count]) => (
                <Badge key={word} variant="neutral" size="sm" className="tabular-nums">
                  "{word}": {count}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-[11px] text-ink-secondary italic block">
              {speech.total_filler_words === 0
                ? 'No filler words detected'
                : 'Filler breakdown not measured'}
            </span>
          )}
        </div>

        <div className="p-3 rounded-lg bg-surface-subtle border border-line space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-ink">Acoustic Pitch (F0)</span>
            <Badge variant={pitchMeasured ? 'info' : 'neutral'} size="sm">
              {pitchMeasured ? 'Measured' : pitchFallbackLabel}
            </Badge>
          </div>
          {pitchMeasured ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink tabular-nums">
              <span>Avg: {speech.average_pitch_hz?.toFixed(1)} Hz</span>
              <span>
                Variation:{' '}
                {speech.pitch_variation_hz !== null && speech.pitch_variation_hz !== undefined
                  ? `${speech.pitch_variation_hz.toFixed(1)} Hz`
                  : 'Not measured'}
              </span>
              {speech.min_pitch_hz !== null && speech.max_pitch_hz !== null && (
                <span>
                  Range: {speech.min_pitch_hz.toFixed(0)}–{speech.max_pitch_hz.toFixed(0)} Hz
                </span>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-ink-secondary italic">
              Pitch telemetry is {pitchFallbackLabel.toLowerCase()}.
            </p>
          )}
        </div>
      </div>

      {showTranscript && (
        <div className="p-3 rounded-lg bg-surface-subtle border border-line space-y-1">
          <span className="text-[10px] uppercase tracking-wider text-ink-secondary font-medium block">
            Audio Transcription
          </span>
          {resolvedTranscript && resolvedTranscript.trim().length > 0 ? (
            <p className="text-ink leading-relaxed whitespace-pre-wrap">
              {resolvedTranscript}
            </p>
          ) : (
            <p className="text-ink-secondary italic">Transcript not available.</p>
          )}
        </div>
      )}
    </div>
  );
}
