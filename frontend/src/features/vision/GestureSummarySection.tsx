import { Hand, Info } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge } from '../../components/common';
import {
  GESTURE_DISPLAY_LABELS,
  GestureLabel,
  GestureMovementLevel,
  GestureSessionSummary,
} from '../../types/gesture';

export interface GestureSummarySectionProps {
  summary: GestureSessionSummary;
}

const MOVEMENT_SUMMARY_TEXT: Record<GestureMovementLevel, string> = {
  not_measured: 'Insufficient visible hand frames to classify movement frequency',
  minimal: 'Minimal movement (steady hand posture)',
  moderate: 'Moderate movement (paced emphasis)',
  frequent: 'Frequent movement across visible frames',
};

export function GestureSummarySection({ summary }: GestureSummarySectionProps) {
  const recognizedEntries = Object.entries(summary.gestureCounts)
    .filter(([key, count]) => key !== 'None' && count > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <Card className="border-line shadow-card animate-fade-up">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark">
              <Hand className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-sm">Observable Hand &amp; Gesture Summary</CardTitle>
              <CardDescription className="text-[11px]">
                Computed locally from {summary.framesProcessed} analyzed webcam frames (non-judgmental telemetry)
              </CardDescription>
            </div>
          </div>
          <Badge variant="info" size="sm">
            Local WASM Inference
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Observable Numeric Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Hand Visibility
            </span>
            <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
              {summary.handVisibilityPercent}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Peak Hands Seen
            </span>
            <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
              {summary.peakHandsCount}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Interruptions
            </span>
            <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
              {summary.interruptionCount}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Visible Frames
            </span>
            <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
              {summary.framesWithHands} / {summary.framesProcessed}
            </span>
          </div>
        </div>

        {/* Neutral Movement Pattern & Gesture Counts */}
        <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-ink-secondary">Observed Movement Pattern:</span>
            <span className="font-medium text-ink">
              {MOVEMENT_SUMMARY_TEXT[summary.movementLevel]}
            </span>
          </div>

          <div className="pt-2 border-t border-line">
            <span className="text-[11px] text-ink-secondary block mb-2">
              Confidently Classified Gestures (Frame Detections):
            </span>
            {recognizedEntries.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {recognizedEntries.map(([gestureKey, count]) => (
                  <Badge key={gestureKey} variant="neutral" size="sm" className="tabular-nums">
                    {GESTURE_DISPLAY_LABELS[gestureKey as GestureLabel] || gestureKey}: {count}
                  </Badge>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-ink-secondary italic">
                No sustained preset gesture classifications met the 55% confidence threshold; hand positions remained neutral or uncategorized.
              </span>
            )}
          </div>
        </div>

        {/* Educational Context Notes */}
        {summary.educationalNotes.length > 0 && (
          <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Info className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>Educational Observations (No Score / No Psychological Claims)</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-ink-secondary leading-relaxed">
              {summary.educationalNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
