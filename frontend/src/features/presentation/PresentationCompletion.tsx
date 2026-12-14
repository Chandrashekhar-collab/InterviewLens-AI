import { CheckCircle2, Clock, Presentation, RotateCcw, Home, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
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
      <Card className="border-violet-800/60 bg-gradient-to-b from-slate-900 to-slate-950">
        <CardContent className="p-6 sm:p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-violet-950/80 border border-violet-800/60 flex items-center justify-center text-violet-400 mx-auto shadow-lg shadow-violet-950/50">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-violet-400">
              Rehearsal Concluded
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 mt-1">
              Presentation Rehearsal Summary
            </h1>
            <p className="text-sm text-slate-300 font-medium mt-1">
              {summary.title}
            </p>
          </div>

          {/* Observable Pacing Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 max-w-xl mx-auto">
            <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 text-center animate-fade-up stagger-1">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">Target Time</span>
              <span className="text-base font-bold text-slate-200 tabular-nums mt-0.5 block">
                {formatTime(summary.targetDurationSeconds)}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 text-center animate-fade-up stagger-2">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">Actual Rehearsal Time</span>
              <span className="text-base font-bold text-slate-100 tabular-nums mt-0.5 flex items-center justify-center gap-1">
                <Clock className="w-3.5 h-3.5 text-violet-400" />
                {formatTime(summary.actualDurationSeconds)}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800 text-center animate-fade-up stagger-3">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">Pacing Variance</span>
              <span
                className={`text-base font-bold tabular-nums mt-0.5 block ${
                  isOvertime ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {isOvertime ? `+${varianceFormatted}` : `-${varianceFormatted}`}
              </span>
            </div>
          </div>

          {/* Qualitative Pacing Note */}
          <div className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-300 max-w-xl mx-auto text-left flex items-start gap-2.5">
            {isOvertime ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-amber-300">Pacing Feedback:</span> You exceeded your target boundary by {varianceFormatted}. Consider condensing your explanation on earlier slides to reserve time for conclusion and Q&A.
                </div>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-emerald-300">Pacing Feedback:</span> Rehearsal concluded comfortably within your target boundary ({varianceFormatted} remaining). Excellent pacing discipline for an academic viva or conference presentation.
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Slide Coverage Summary */}
      <Card>
        <CardContent className="p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400">
              <Presentation className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-slate-200">Slide Coverage</h4>
              <p className="text-[11px] text-slate-400">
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

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-800/60">
        <Link to="/" className="w-full sm:w-auto">
          <Button variant="outline" size="md" className="w-full sm:w-auto" leftIcon={<Home className="w-4 h-4" />}>
            Return to Dashboard
          </Button>
        </Link>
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
  );
}
