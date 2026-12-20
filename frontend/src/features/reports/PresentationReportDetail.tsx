import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Mic,
  Presentation,
  Sparkles,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/common';
import type { PresentationReportResponse } from '../../types/api';
import { BackendTelemetrySummaryCard } from './BackendTelemetrySummaryCard';
import {
  formatDateTime,
  formatDurationSeconds,
  formatNumberValue,
  formatScoreOutOf100,
  formatStatusLabel,
  getStatusBadgeVariant,
  ScoreBar,
  ScoreRing,
} from './ScoreBar';

export interface PresentationReportDetailProps {
  report: PresentationReportResponse;
}

export function PresentationReportDetail({ report }: PresentationReportDetailProps) {
  const { presentation, speech_analysis: speech } = report;
  const isCompleted = presentation.status === 'completed';
  const coveragePct = report.total_slides_count > 0 ? report.slide_coverage_ratio * 100 : null;
  const coveredSet = new Set(presentation.covered_slides ?? []);

  const hasActualDuration =
    presentation.actual_duration_seconds !== null &&
    presentation.actual_duration_seconds !== undefined;

  const varianceSeconds = hasActualDuration
    ? (presentation.actual_duration_seconds ?? 0) - presentation.target_duration_seconds
    : null;

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header Summary Card */}
      <Card className="border-line bg-canvas">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={getStatusBadgeVariant(presentation.status)} size="sm" hasDot>
                  {formatStatusLabel(presentation.status)}
                </Badge>
                <Badge variant="default" size="sm">
                  {presentation.target_audience}
                </Badge>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-ink break-words">
                {presentation.title}
              </h2>
              <p className="text-xs text-ink-secondary">
                Topic: <span className="text-ink font-medium">{presentation.topic}</span>
                {' · '}
                Created {formatDateTime(presentation.created_at)}
                {presentation.completed_at
                  ? ` · Completed ${formatDateTime(presentation.completed_at)}`
                  : ''}
              </p>
            </div>

            <div className="shrink-0 p-3.5 rounded-xl bg-surface-subtle border border-line">
              <ScoreRing
                label="Slide Coverage"
                value={coveragePct}
                emptyLabel="No slides defined"
              />
            </div>
          </div>

          {!isCompleted && (
            <Alert variant="info" title={`Session Status: ${formatStatusLabel(presentation.status)}`}>
              This presentation session has not been completed on the backend. Recorded slide coverage and timing remain partial until concluded.
            </Alert>
          )}

          {/* Pacing & Timing KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Slides Rehearsed</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {report.slides_covered_count} / {report.total_slides_count}
              </span>
              <span className="text-[11px] text-ink-secondary">
                {coveragePct !== null ? `${Math.round(coveragePct)}% outline coverage` : 'No slides'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Target Duration</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                <span>{formatDurationSeconds(presentation.target_duration_seconds)}</span>
              </span>
              <span className="text-[11px] text-ink-secondary">Planned timebox</span>
            </div>

            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Actual Duration</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {formatDurationSeconds(presentation.actual_duration_seconds, 'Not recorded')}
              </span>
              <span className="text-[11px] text-ink-secondary">
                {varianceSeconds !== null
                  ? varianceSeconds > 0
                    ? `+${formatDurationSeconds(varianceSeconds)} over target`
                    : `${formatDurationSeconds(Math.abs(varianceSeconds))} under target`
                  : 'Recorded on completion'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Speech Pacing Status</span>
              <span className="text-base font-bold text-ink capitalize mt-0.5 block">
                {report.pacing_status ?? 'Not assessed'}
              </span>
              <span className="text-[11px] text-ink-secondary">
                {report.pacing_status ? 'From backend speech analysis' : 'Audio not submitted'}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Slide Coverage & Outline Checklist */}
      <Card>
        <CardHeader className="pb-3 border-b border-line">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Presentation className="w-4 h-4 text-accent" aria-hidden="true" />
              <CardTitle className="text-sm">Slide Outline &amp; Coverage</CardTitle>
            </div>
            <Badge
              variant={
                report.total_slides_count > 0 &&
                report.slides_covered_count === report.total_slides_count
                  ? 'success'
                  : 'info'
              }
              size="sm"
            >
              {report.slides_covered_count} of {report.total_slides_count} Covered
            </Badge>
          </div>
          <CardDescription className="text-xs">
            Tracks slides reached during live presentation synchronization.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 space-y-4">
          <ScoreBar
            label="Outline Coverage"
            value={coveragePct}
            emptyLabel="No slides"
            tone="violet"
          />

          <div className="space-y-2">
            {presentation.slide_outline.map((slideTitle, idx) => {
              const isCovered = coveredSet.has(idx);
              return (
                <div
                  key={`${idx}-${slideTitle}`}
                  className={`flex items-center justify-between gap-3 p-3 rounded-lg border text-xs ${
                    isCovered
                      ? 'bg-accent-tint border-accent-border text-ink'
                      : 'bg-surface-subtle border-line text-ink-secondary'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isCovered ? (
                      <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-4 h-4 text-ink-secondary/60 shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-mono text-[11px] text-ink-secondary shrink-0">
                      Slide {idx + 1}
                    </span>
                    <span className="truncate font-medium">{slideTitle}</span>
                  </div>
                  <Badge variant={isCovered ? 'success' : 'neutral'} size="sm">
                    {isCovered ? 'Covered' : 'Not covered'}
                  </Badge>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Speech Analysis (Conditional on Audio Submission) */}
      <Card>
        <CardHeader className="pb-3 border-b border-line">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mic className="w-4 h-4 text-accent" aria-hidden="true" />
              <CardTitle className="text-sm">Speech Delivery Analysis</CardTitle>
            </div>
            <Badge variant={speech ? 'info' : 'neutral'} size="sm">
              {speech ? speech.processing_status : 'Not submitted'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-5 text-xs">
          {speech ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Words / Min</span>
                  <span className="text-sm font-bold text-ink tabular-nums">
                    {formatNumberValue(speech.words_per_minute, 1, 'Not measured', ' WPM')}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Fluency Score</span>
                  <span className="text-sm font-bold text-ink tabular-nums">
                    {speech.fluency_score !== null
                      ? formatScoreOutOf100(speech.fluency_score)
                      : 'Not assessed'}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Filler Words</span>
                  <span className="text-sm font-bold text-ink tabular-nums">
                    {speech.total_filler_words ?? 'Not measured'}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Long Pauses</span>
                  <span className="text-sm font-bold text-ink tabular-nums">
                    {speech.long_pause_count ?? 'Not measured'}
                  </span>
                </div>
              </div>
              {speech.transcription && (
                <div className="p-3.5 rounded-lg bg-surface-subtle border border-line text-ink leading-relaxed whitespace-pre-wrap">
                  {speech.transcription}
                </div>
              )}
            </div>
          ) : (
            <p className="text-ink-secondary p-3.5 rounded-lg bg-surface-subtle border border-line leading-relaxed">
              Speech analysis is <span className="text-ink font-medium">Not assessed</span> because no audio recording was uploaded or attached to this presentation session.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Persisted CV Telemetry */}
      <BackendTelemetrySummaryCard
        headOrientation={report.head_orientation}
        gestureObservations={report.gesture_observations}
        missingMetrics={report.missing_metrics}
      />

      {/* Strengths & Suggestions */}
      <Card>
        <CardHeader className="pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
            <CardTitle className="text-sm">Presentation Feedback</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-2">
            <h4 className="font-semibold text-accent-dark flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Strengths</span>
            </h4>
            {report.strengths.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1 text-ink leading-relaxed">
                {report.strengths.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-secondary italic">No strengths recorded.</p>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-2">
            <h4 className="font-semibold text-[#B45309] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Improvement Suggestions</span>
            </h4>
            {report.improvement_suggestions.length > 0 ? (
              <ul className="list-disc pl-4 space-y-1 text-ink leading-relaxed">
                {report.improvement_suggestions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-secondary italic">No improvement suggestions recorded.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
