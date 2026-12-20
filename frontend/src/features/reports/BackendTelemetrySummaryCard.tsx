import { Compass, Hand, Info, ShieldCheck } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/common';
import type {
  GestureObservationSummaryResponse,
  HeadOrientationSummaryResponse,
} from '../../types/api';
import {
  formatMissingMetricLabel,
  formatNumberValue,
  formatRatioPercent,
  formatSignedDegree,
} from './ScoreBar';

export interface BackendTelemetrySummaryCardProps {
  headOrientation: HeadOrientationSummaryResponse | null;
  gestureObservations: GestureObservationSummaryResponse | null;
  missingMetrics: string[];
}

export function BackendTelemetrySummaryCard({
  headOrientation,
  gestureObservations,
  missingMetrics,
}: BackendTelemetrySummaryCardProps) {
  const gestureBreakdownEntries = gestureObservations
    ? Object.entries(gestureObservations.recognized_gestures_breakdown)
        .filter(([, count]) => typeof count === 'number' && count > 0)
        .sort((a, b) => b[1] - a[1])
    : [];

  return (
    <Card className="border-line shadow-card">
      <CardHeader className="pb-3 border-b border-line">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm text-ink">
              Persisted Computer-Vision Telemetry
            </CardTitle>
            <CardDescription className="text-xs">
              Aggregated observable framing &amp; hand-visibility metrics recorded by the backend (never claims psychological traits).
            </CardDescription>
          </div>
          {missingMetrics.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-ink-secondary">Not recorded:</span>
              {missingMetrics.map((metric) => (
                <Badge key={metric} variant="neutral" size="sm">
                  {formatMissingMetricLabel(metric)}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        {/* Head Orientation Telemetry */}
        <div className="p-4 rounded-xl bg-surface-subtle border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark">
                <Compass className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h4 className="font-semibold text-ink">Head Orientation</h4>
                <span className="text-[11px] text-ink-secondary">
                  {headOrientation ? `Source: ${headOrientation.source}` : 'Optional webcam telemetry'}
                </span>
              </div>
            </div>
            <Badge variant={headOrientation ? 'success' : 'neutral'} size="sm">
              {headOrientation ? `${headOrientation.valid_samples} / ${headOrientation.total_samples} valid` : 'Not submitted'}
            </Badge>
          </div>

          {!headOrientation ? (
            <p className="text-ink-secondary leading-relaxed bg-canvas border border-line rounded-lg p-3">
              Head-orientation telemetry was <span className="text-ink font-medium">Not submitted</span> for this session.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Coverage</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatRatioPercent(headOrientation.measurement_coverage)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Facing Camera</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatRatioPercent(headOrientation.facing_camera_ratio, 'Not computed')}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Avg Confidence</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatRatioPercent(headOrientation.avg_confidence, 'Not computed')}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Avg Yaw / Pitch / Roll</span>
                  <span className="font-mono text-[11px] text-ink tabular-nums">
                    {headOrientation.valid_samples > 0
                      ? `${formatSignedDegree(headOrientation.avg_yaw_deg)} / ${formatSignedDegree(headOrientation.avg_pitch_deg)} / ${formatSignedDegree(headOrientation.avg_roll_deg)}`
                      : 'Not measured'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Direction Changes</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {headOrientation.direction_changes}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Interruptions</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {headOrientation.tracking_interruptions}
                  </span>
                </div>
              </div>

              {headOrientation.limitation_note && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-canvas border border-line text-[11px] text-ink-secondary">
                  <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{headOrientation.limitation_note}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Gesture Observations Telemetry */}
        <div className="p-4 rounded-xl bg-surface-subtle border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-canvas border border-line flex items-center justify-center text-ink">
                <Hand className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h4 className="font-semibold text-ink">Gesture Observations</h4>
                <span className="text-[11px] text-ink-secondary">
                  {gestureObservations ? `Source: ${gestureObservations.source}` : 'Optional webcam telemetry'}
                </span>
              </div>
            </div>
            <Badge variant={gestureObservations ? 'success' : 'neutral'} size="sm">
              {gestureObservations
                ? `${gestureObservations.valid_samples} / ${gestureObservations.total_samples} valid`
                : 'Not submitted'}
            </Badge>
          </div>

          {!gestureObservations ? (
            <p className="text-ink-secondary leading-relaxed bg-canvas border border-line rounded-lg p-3">
              Hand-gesture observations were <span className="text-ink font-medium">Not submitted</span> for this session.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Tracking Coverage</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatRatioPercent(gestureObservations.tracking_coverage)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Hand Visibility</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatRatioPercent(gestureObservations.hand_visibility_ratio)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Avg Visible Hands</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatNumberValue(gestureObservations.avg_visible_hands, 2, 'Not measured')}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Gesture Events</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {gestureObservations.total_gesture_events}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Movement Frames</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {gestureObservations.movement_observations_count}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-canvas border border-line">
                  <span className="text-[10px] uppercase text-ink-secondary block">Avg Confidence</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatRatioPercent(gestureObservations.avg_confidence, 'Not computed')}
                  </span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-canvas border border-line">
                <span className="text-[10px] uppercase text-ink-secondary block mb-1.5">
                  Recognized Gestures Breakdown
                </span>
                {gestureBreakdownEntries.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {gestureBreakdownEntries.map(([label, count]) => (
                      <Badge key={label} variant="neutral" size="sm" className="tabular-nums">
                        {label.replace(/_/g, ' ')}: {count}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] text-ink-secondary italic">
                    No classified gestures recorded in submitted samples.
                  </span>
                )}
              </div>

              {gestureObservations.limitation_note && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-canvas border border-line text-[11px] text-ink-secondary">
                  <Info className="w-3.5 h-3.5 text-ink shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{gestureObservations.limitation_note}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
