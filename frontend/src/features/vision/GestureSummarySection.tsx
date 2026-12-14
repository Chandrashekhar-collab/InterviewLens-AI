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
    <Card className="border-cyan-800/40 animate-fade-up">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-cyan-950/70 border border-cyan-800/60 flex items-center justify-center text-cyan-400">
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
          <div className="p-3 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
            <span className="text-[10px] text-slate-400 uppercase font-medium block">
              Hand Visibility
            </span>
            <span className="text-base font-bold text-slate-100 tabular-nums mt-0.5 block">
              {summary.handVisibilityPercent}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
            <span className="text-[10px] text-slate-400 uppercase font-medium block">
              Peak Hands Seen
            </span>
            <span className="text-base font-bold text-slate-100 tabular-nums mt-0.5 block">
              {summary.peakHandsCount}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
            <span className="text-[10px] text-slate-400 uppercase font-medium block">
              Interruptions
            </span>
            <span className="text-base font-bold text-slate-100 tabular-nums mt-0.5 block">
              {summary.interruptionCount}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-950/75 border border-slate-800 text-center">
            <span className="text-[10px] text-slate-400 uppercase font-medium block">
              Visible Frames
            </span>
            <span className="text-base font-bold text-slate-100 tabular-nums mt-0.5 block">
              {summary.framesWithHands} / {summary.framesProcessed}
            </span>
          </div>
        </div>

        {/* Neutral Movement Pattern & Gesture Counts */}
        <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-400">Observed Movement Pattern:</span>
            <span className="font-medium text-slate-200">
              {MOVEMENT_SUMMARY_TEXT[summary.movementLevel]}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-800/70">
            <span className="text-[11px] text-slate-400 block mb-2">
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
              <span className="text-[11px] text-slate-500 italic">
                No sustained preset gesture classifications met the 55% confidence threshold; hand positions remained neutral or uncategorized.
              </span>
            )}
          </div>
        </div>

        {/* Educational Context Notes */}
        {summary.educationalNotes.length > 0 && (
          <div className="p-3.5 rounded-lg bg-slate-900/70 border border-slate-800/90 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Educational Observations (No Score / No Psychological Claims)</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-300 leading-relaxed">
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
