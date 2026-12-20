import { Compass, Info, ShieldCheck } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
} from '../../components/common';
import {
  HeadOrientationSessionSummary,
  TrackingReliabilityLevel,
} from '../../types/headOrientation';

export interface HeadOrientationSummarySectionProps {
  summary?: HeadOrientationSessionSummary;
}

const RELIABILITY_BADGES: Record<
  TrackingReliabilityLevel,
  { label: string; variant: 'success' | 'info' | 'warning' | 'neutral' }
> = {
  high: { label: 'High Reliability', variant: 'success' },
  moderate: { label: 'Moderate Reliability', variant: 'info' },
  low: { label: 'Low Reliability', variant: 'warning' },
  insufficient: { label: 'Insufficient Data', variant: 'neutral' },
};

function formatSec(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, '0')}s`;
}

export function HeadOrientationSummarySection({
  summary,
}: HeadOrientationSummarySectionProps) {
  // Explicitly handle unenabled monitor
  if (!summary || !summary.wasEnabled) {
    return (
      <Card className="border-line shadow-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-surface-subtle border border-line flex items-center justify-center text-ink-secondary">
              <Compass className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-sm">Head Orientation Observations</CardTitle>
              <CardDescription className="text-[11px]">
                Optional webcam head-pose monitoring summary
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-xs text-ink-secondary p-3.5 rounded-lg bg-surface-subtle border border-line">
            Head orientation monitoring was not enabled during this session.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Explicitly handle insufficient tracked frames
  if (!summary.sufficientData) {
    return (
      <Card className="border-[#FDE68A] shadow-card">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[#D97706]">
                <Compass className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <CardTitle className="text-sm">Head Orientation Observations</CardTitle>
                <CardDescription className="text-[11px]">
                  {summary.framesProcessed} sampled frame(s) processed ({summary.framesWithFace} tracked)
                </CardDescription>
              </div>
            </div>
            <Badge variant="neutral" size="sm">Insufficient Data</Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-xs text-ink-secondary p-3.5 rounded-lg bg-surface-subtle border border-line">
            Insufficient tracking data to generate reliable head orientation observations.
          </p>
        </CardContent>
      </Card>
    );
  }

  const reliabilityInfo = RELIABILITY_BADGES[summary.reliability];

  return (
    <Card className="border-line shadow-card animate-fade-up">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark">
              <Compass className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-sm">Head Orientation Observations</CardTitle>
              <CardDescription className="text-[11px]">
                Approximate local telemetry from {summary.framesWithFace} tracked frames (not eye gaze or confidence)
              </CardDescription>
            </div>
          </div>
          <Badge variant={reliabilityInfo.variant} size="sm">
            {reliabilityInfo.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Coverage & Time Distribution */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Tracking Coverage
            </span>
            <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
              {summary.trackingCoveragePercent}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Frontal Range Time
            </span>
            <span className="text-base font-bold text-accent-dark tabular-nums mt-0.5 block">
              {formatSec(summary.frontalDurationSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Outside Frontal
            </span>
            <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
              {formatSec(summary.nonFrontalDurationSeconds)}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center">
            <span className="text-[10px] text-ink-secondary uppercase font-medium block">
              Orientation Changes
            </span>
            <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
              {summary.sustainedOrientationChanges}
            </span>
          </div>
        </div>

        {/* Average Approximate Angles & Interruptions */}
        <div className="p-3.5 rounded-lg bg-surface-subtle border border-line grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-[10px] text-ink-secondary block">Avg Approx. Yaw</span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {summary.avgYawDeg !== null ? `~${summary.avgYawDeg > 0 ? '+' : ''}${summary.avgYawDeg}°` : '—'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-ink-secondary block">Avg Approx. Pitch</span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {summary.avgPitchDeg !== null ? `~${summary.avgPitchDeg > 0 ? '+' : ''}${summary.avgPitchDeg}°` : '—'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-ink-secondary block">Avg Approx. Roll</span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {summary.avgRollDeg !== null ? `~${summary.avgRollDeg > 0 ? '+' : ''}${summary.avgRollDeg}°` : '—'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-ink-secondary block">Tracking Interruptions</span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {summary.trackingInterruptions}
            </span>
          </div>
        </div>

        {/* Neutral Observations */}
        <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Info className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>Observable Notes</span>
          </div>
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-ink-secondary leading-relaxed">
            {summary.observations.map((obs, idx) => (
              <li key={idx}>{obs}</li>
            ))}
          </ul>
          <p className="text-[10px] text-ink-secondary pt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3 h-3 text-accent shrink-0" aria-hidden="true" />
            <span>Note: Head orientation approximates head posture only and does not measure eye contact or psychological confidence.</span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
