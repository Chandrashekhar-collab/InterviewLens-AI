import { CheckCircle2, Clock, Presentation, RotateCcw, Home, AlertTriangle, Cloud, BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
} from '../../components/common';
import { PresentationSessionSummary } from '../../types/session';
import { GestureSummarySection, HeadOrientationSummarySection } from '../vision';

export interface PresentationCompletionProps {
  summary: PresentationSessionSummary;
  onRestart: () => void;
}

export function PresentationCompletion({ summary, onRestart }: PresentationCompletionProps) {
  const formatTime = (secs: number) => {
    const abs = Math.abs(secs);
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    return `${m}m ${s.toString().padStart(2, '0')}s`;
  };

  const isOvertime = summary.varianceSeconds > 0;
  const varianceFormatted = formatTime(summary.varianceSeconds);

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-up">
      {/* Hero Card */}
      <Card className="border-line shadow-card bg-canvas">
        <CardContent className="p-6 sm:p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-accent-tint border border-accent-border flex items-center justify-center text-accent mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-dark">
              Rehearsal Concluded
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-ink mt-1">
              Presentation Rehearsal Summary
            </h1>
            <p className="text-sm text-ink-secondary font-medium mt-1">
              {summary.title}
            </p>
          </div>

          {/* Observable Pacing Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 max-w-xl mx-auto">
            <div className="p-3.5 rounded-lg bg-surface-subtle border border-line text-center animate-fade-up stagger-1">
              <span className="text-[10px] text-ink-secondary uppercase font-medium block">Target Time</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {formatTime(summary.targetDurationSeconds)}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-subtle border border-line text-center animate-fade-up stagger-2">
              <span className="text-[10px] text-ink-secondary uppercase font-medium block">Actual Rehearsal Time</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 flex items-center justify-center gap-1">
                <Clock className="w-3.5 h-3.5 text-accent" />
                {formatTime(summary.actualDurationSeconds)}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-subtle border border-line text-center animate-fade-up stagger-3">
              <span className="text-[10px] text-ink-secondary uppercase font-medium block">Pacing Variance</span>
              <span
                className={`text-base font-bold tabular-nums mt-0.5 block ${
                  isOvertime ? 'text-[#B45309]' : 'text-accent-dark'
                }`}
              >
                {isOvertime ? `+${varianceFormatted}` : `-${varianceFormatted}`}
              </span>
            </div>
          </div>

          {/* Qualitative Pacing Note */}
          <div
            className={`p-3.5 rounded-lg border text-xs max-w-xl mx-auto text-left flex items-start gap-2.5 ${
              isOvertime
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                : 'bg-accent-tint border-accent-border text-accent-darker'
            }`}
          >
            {isOvertime ? (
              <>
                <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#92400E]">Pacing Feedback:</span> You exceeded your target boundary by {varianceFormatted}. Consider condensing your explanation on earlier slides to reserve time for conclusion and Q&A.
                </div>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-accent-dark">Pacing Feedback:</span> Rehearsal concluded comfortably within your target boundary ({varianceFormatted} remaining). Excellent pacing discipline for an academic viva or conference presentation.
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Slide Coverage Summary */}
      <Card>
        <CardContent className="p-5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-subtle border border-line flex items-center justify-center text-ink shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-ink">Slide Coverage</h4>
              <p className="text-[11px] text-ink-secondary">
                {summary.completedSlides === summary.totalSlides
                  ? `All ${summary.totalSlides} slides in your presentation outline were rehearsed.`
                  : `${summary.completedSlides} of ${summary.totalSlides} slides in your presentation outline were rehearsed.`}
              </p>
            </div>
          </div>
          <Badge
            variant={summary.completedSlides === summary.totalSlides ? 'success' : 'warning'}
            size="sm"
          >
            {summary.completedSlides} of {summary.totalSlides} Reviewed
          </Badge>
        </CardContent>
      </Card>

      {/* Head Orientation Observations (Always rendered transparently) */}
      <HeadOrientationSummarySection summary={summary.headOrientationSummary} />

      {/* Optional Observable Gesture & Hand Visibility Summary */}
      {summary.gestureSummary && (
        <GestureSummarySection summary={summary.gestureSummary} />
      )}

      {/* Sync Warnings or Preserved Local Summary Notice */}
      {summary.backendSyncWarnings && summary.backendSyncWarnings.length > 0 && (
        <Alert variant="warning" title="Live Synchronization Notice">
          <ul className="list-disc pl-4 space-y-1">
            {summary.backendSyncWarnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </Alert>
      )}

      {/* Persisted Backend Assessment Report */}
      {summary.backendReport && (
        <Card className="border-line shadow-card">
          <CardHeader className="pb-3 border-b border-line flex flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-accent" aria-hidden="true" />
              <CardTitle className="text-sm text-ink">
                Persisted Backend Presentation Assessment
              </CardTitle>
            </div>
            <Badge variant="success" size="sm">
              Saved ({summary.backendReport.presentation.status})
            </Badge>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs text-ink">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                <span className="text-[11px] text-ink-secondary block">Backend Slide Coverage</span>
                <span className="text-sm font-semibold text-ink">
                  {summary.backendReport.slides_covered_count} / {summary.backendReport.total_slides_count} ({Math.round(summary.backendReport.slide_coverage_ratio * 100)}%)
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                <span className="text-[11px] text-ink-secondary block">Backend Speech Pacing</span>
                <span className="text-sm font-semibold text-ink">
                  {summary.backendReport.pacing_status ?? 'Not assessed (audio upload unavailable)'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                <span className="text-[11px] text-ink-secondary block">Persisted CV Telemetry</span>
                <span className="text-sm font-semibold text-ink">
                  {summary.backendReport.head_orientation || summary.backendReport.gesture_observations
                    ? [
                        summary.backendReport.head_orientation ? 'Head Pose' : null,
                        summary.backendReport.gesture_observations ? 'Gestures' : null,
                      ]
                        .filter(Boolean)
                        .join(' + ')
                    : 'None submitted'}
                </span>
              </div>
            </div>

            {summary.backendReport.strengths.length > 0 && (
              <div>
                <h4 className="font-semibold text-accent-dark mb-1">Backend Strengths</h4>
                <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                  {summary.backendReport.strengths.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {summary.backendReport.improvement_suggestions.length > 0 && (
              <div>
                <h4 className="font-semibold text-[#B45309] mb-1">Improvement Suggestions</h4>
                <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                  {summary.backendReport.improvement_suggestions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {summary.backendReport.missing_metrics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-ink-secondary mr-1">Not measured on backend:</span>
                {summary.backendReport.missing_metrics.map((metric) => (
                  <Badge key={metric} variant="neutral" size="sm">
                    {metric}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-line">
        <Link to="/" className="w-full sm:w-auto">
          <Button variant="outline" size="md" className="w-full sm:w-auto" leftIcon={<Home className="w-4 h-4" />}>
            Return to Dashboard
          </Button>
        </Link>
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          {summary.liveMode && summary.backendReport && (
            <Link
              to={`/reports?type=presentation&id=${encodeURIComponent(summary.backendReport.presentation.id)}`}
              className="w-full sm:w-auto"
            >
              <Button variant="secondary" size="md" className="w-full sm:w-auto" leftIcon={<BarChart3 className="w-4 h-4 text-accent" />}>
                View in Reports
              </Button>
            </Link>
          )}
          <Button
            variant="primary"
            size="md"
            onClick={onRestart}
            className="w-full sm:w-auto"
            leftIcon={<RotateCcw className="w-4 h-4" />}
          >
            Rehearse Presentation Again
          </Button>
        </div>
      </div>
    </div>
  );
}
