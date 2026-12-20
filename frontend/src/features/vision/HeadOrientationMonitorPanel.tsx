import {
  Compass,
  Pause,
  Play,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertTriangle,
  Users,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardContent,
  Badge,
  Button,
  Alert,
  Accordion,
} from '../../components/common';
import {
  FaceTrackingStatus,
  HeadOrientationTelemetry,
  TrackingReliabilityLevel,
} from '../../types/headOrientation';
import { unlockOrientationAlertAudio } from '../../services/vision/orientationAlerts';

export interface HeadOrientationMonitorPanelProps {
  isCameraActive: boolean;
  isEnabled: boolean;
  isPaused: boolean;
  overlayVisible: boolean;
  delegateUsed: 'GPU' | 'CPU' | null;
  onToggleEnabled: () => void;
  onTogglePause: () => void;
  onToggleOverlay: () => void;
  telemetry: HeadOrientationTelemetry;
}

const STATUS_DISPLAY: Record<
  FaceTrackingStatus,
  { label: string; variant: 'neutral' | 'warning' | 'success' | 'error' | 'info' }
> = {
  standby: { label: 'Standby', variant: 'neutral' },
  initializing: { label: 'Initializing...', variant: 'warning' },
  detecting: { label: 'Detecting', variant: 'info' },
  face_detected: { label: 'Face Detected', variant: 'success' },
  tracking_lost: { label: 'Tracking Lost', variant: 'warning' },
  paused: { label: 'Paused', variant: 'neutral' },
  error: { label: 'Error', variant: 'error' },
};

const RELIABILITY_LABEL: Record<TrackingReliabilityLevel, string> = {
  high: 'High',
  moderate: 'Moderate',
  low: 'Low',
  insufficient: 'Sampling',
};

function formatDurationSec(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function AngleAxisBar({
  label,
  degrees,
  maxRange = 45,
}: {
  label: string;
  degrees: number | null;
  maxRange?: number;
}) {
  const clamped =
    degrees !== null ? Math.max(-maxRange, Math.min(maxRange, degrees)) : 0;
  const offsetPct = 50 + (clamped / maxRange) * 45;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-ink-secondary">{label}</span>
        <span className="font-mono tabular-nums text-ink font-medium">
          {degrees !== null ? `~${degrees > 0 ? '+' : ''}${degrees.toFixed(1)}°` : '—'}
        </span>
      </div>
      <div className="relative h-1.5 w-full rounded-full bg-canvas border border-line overflow-hidden">
        {/* Center neutral tick */}
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-0 bottom-0 w-px bg-line-strong"
        />
        {degrees !== null && (
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 w-2 -ml-1 rounded-full bg-accent transition-[left] duration-150"
            style={{ left: `${offsetPct}%` }}
          />
        )}
      </div>
    </div>
  );
}

export function HeadOrientationMonitorPanel({
  isCameraActive,
  isEnabled,
  isPaused,
  overlayVisible,
  delegateUsed,
  onToggleEnabled,
  onTogglePause,
  onToggleOverlay,
  telemetry,
}: HeadOrientationMonitorPanelProps) {
  const statusInfo =
    !isCameraActive || !isEnabled
      ? STATUS_DISPLAY.standby
      : STATUS_DISPLAY[telemetry.trackingStatus];

  const isRunning = isCameraActive && isEnabled;
  const hasMeasurements = isRunning && telemetry.framesProcessed > 0;
  const isFrontal = telemetry.direction === 'Facing Camera';

  return (
    <Card className="transition-colors duration-200">
      <CardHeader className="py-2.5 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Compass className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span>Head Orientation Monitor</span>
        </div>
        <Badge
          variant={statusInfo.variant}
          size="sm"
          hasDot={
            telemetry.trackingStatus === 'face_detected' ||
            telemetry.trackingStatus === 'initializing'
          }
        >
          {statusInfo.label}
        </Badge>
      </CardHeader>

      <CardContent className="p-4 space-y-3">
        {!isCameraActive && (
          <p className="text-[11px] text-ink-secondary leading-relaxed">
            Enable webcam self-view above to run optional local facial landmark head-orientation estimation.
          </p>
        )}

        {telemetry.error && (
          <Alert variant="error" title="Head Tracking Notice">
            <p className="text-[11px]">{telemetry.error}</p>
          </Alert>
        )}

        {isRunning && telemetry.multipleFacesDetected && (
          <div className="p-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] flex items-center gap-2 animate-fade-in">
            <Users className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
            <span>{telemetry.faceCount} faces detected — tracking primary subject.</span>
          </div>
        )}

        {isRunning && telemetry.trackingStatus === 'tracking_lost' && (
          <div className="p-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] flex items-center gap-2 animate-fade-in">
            <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
            <span>Face tracking temporarily lost. Re-center face or check front lighting.</span>
          </div>
        )}

        {/* Live Telemetry Readouts */}
        {hasMeasurements && (
          <div className="space-y-3 animate-fade-in">
            {/* Classified Head Direction */}
            <div className="p-2.5 rounded-lg bg-surface-subtle border border-line flex items-center justify-between gap-2">
              <span className="text-[11px] text-ink-secondary">Head Direction</span>
              <span
                className={`text-xs font-semibold transition-colors ${
                  telemetry.direction === 'Tracking Unavailable'
                    ? 'text-ink-secondary'
                    : isFrontal
                    ? 'text-accent-dark'
                    : 'text-ink'
                }`}
              >
                {telemetry.direction}
              </span>
            </div>

            {/* Approximate Yaw / Pitch / Roll Gauges */}
            <div className="p-3 rounded-lg bg-surface-subtle border border-line space-y-2.5">
              <div className="flex items-center justify-between text-[10px] text-ink-secondary uppercase tracking-wider">
                <span>Approx. Head Angles</span>
                <span>
                  {telemetry.angles?.source === 'transformation_matrix'
                    ? '3D Matrix'
                    : telemetry.angles?.source === 'landmark_geometry'
                    ? 'Geometry'
                    : 'Standby'}
                </span>
              </div>
              <AngleAxisBar
                label="Yaw (Left / Right)"
                degrees={telemetry.angles?.yawDeg ?? null}
              />
              <AngleAxisBar
                label="Pitch (Down / Up)"
                degrees={telemetry.angles?.pitchDeg ?? null}
              />
              <AngleAxisBar
                label="Roll (Tilt L / R)"
                degrees={telemetry.angles?.rollDeg ?? null}
              />
            </div>

            {/* Coverage & Timing Metrics */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                <span>Tracking Coverage</span>
                <span className="font-mono tabular-nums text-ink font-medium">
                  {telemetry.trackingCoveragePercent}% ({telemetry.framesWithFace}/{telemetry.framesProcessed})
                </span>
              </div>
              <div
                className="w-full h-1.5 rounded-full bg-surface-subtle border border-line overflow-hidden"
                role="progressbar"
                aria-valuenow={telemetry.trackingCoveragePercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Face tracking coverage percentage"
              >
                <div
                  className="h-full bg-accent transition-all duration-200"
                  style={{ width: `${telemetry.trackingCoveragePercent}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded-lg bg-surface-subtle border border-line">
                <span className="text-ink-secondary block text-[10px]">Frontal Time</span>
                <span className="font-mono font-medium text-ink tabular-nums mt-0.5 block">
                  {formatDurationSec(telemetry.frontalDurationSeconds)}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-surface-subtle border border-line">
                <span className="text-ink-secondary block text-[10px]">Reliability</span>
                <span className="font-medium text-ink mt-0.5 block">
                  {RELIABILITY_LABEL[telemetry.reliability]}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-surface-subtle border border-line">
                <span className="text-ink-secondary block text-[10px]">Orientation Events</span>
                <span className="font-mono font-medium text-ink tabular-nums mt-0.5 block">
                  {telemetry.orientationChangeEvents}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-surface-subtle border border-line">
                <span className="text-ink-secondary block text-[10px]">Interruptions</span>
                <span className="font-mono font-medium text-ink tabular-nums mt-0.5 block">
                  {telemetry.interruptionCount}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Independent Controls */}
        <div className="space-y-2">
          <Button
            variant={isEnabled ? 'outline' : 'secondary'}
            size="sm"
            className="w-full text-xs"
            onClick={() => {
              if (!isEnabled) {
                unlockOrientationAlertAudio();
              }
              onToggleEnabled();
            }}
            disabled={!isCameraActive}
            isLoading={isRunning && telemetry.trackingStatus === 'initializing'}
            leftIcon={<Compass className="w-3.5 h-3.5 text-accent" />}
          >
            {isEnabled ? 'Disable Head Orientation' : 'Enable Head Orientation'}
          </Button>

          {isRunning && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="text-[11px] border border-line"
                onClick={() => {
                  if (isPaused) {
                    unlockOrientationAlertAudio();
                  }
                  onTogglePause();
                }}
                leftIcon={
                  isPaused ? (
                    <Play className="w-3 h-3 text-accent" />
                  ) : (
                    <Pause className="w-3 h-3 text-[#D97706]" />
                  )
                }
              >
                {isPaused ? 'Resume' : 'Pause'}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                className="text-[11px] border border-line"
                onClick={onToggleOverlay}
                leftIcon={
                  overlayVisible ? (
                    <EyeOff className="w-3 h-3 text-ink-secondary" />
                  ) : (
                    <Eye className="w-3 h-3 text-ink" />
                  )
                }
              >
                {overlayVisible ? 'Hide Guide' : 'Show Guide'}
              </Button>
            </div>
          )}
        </div>

        {/* Transparent Methodology & Limitations */}
        <Accordion
          title="Estimation Method &amp; Privacy"
          className="bg-surface-subtle border-line"
        >
          <div className="space-y-2 text-[11px] text-ink-secondary leading-relaxed pt-1">
            <p>
              <strong className="text-ink">Approximate 3D Pose:</strong> Derived locally via MediaPipe Face Landmarker transformation matrix{delegateUsed ? ` (${delegateUsed} delegate)` : ''}. Angles (`~°`) are approximate estimates under uncalibrated webcam assumptions.
            </p>
            <p>
              <strong className="text-ink">Not Eye Contact:</strong> Measures physical head orientation relative to camera axis—never eye gaze, attention, or psychological state.
            </p>
            <p className="flex items-start gap-1.5 text-accent-dark font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
              <span>100% local WASM inference. Blendshapes disabled; zero face images or video saved.</span>
            </p>
          </div>
        </Accordion>
      </CardContent>
    </Card>
  );
}
