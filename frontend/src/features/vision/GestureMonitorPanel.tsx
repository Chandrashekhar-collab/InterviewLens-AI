import { Hand, ShieldCheck, AlertCircle, Sparkles, Eye, EyeOff } from 'lucide-react';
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
  GESTURE_DISPLAY_LABELS,
  GestureMovementLevel,
  GestureTelemetrySnapshot,
} from '../../types/gesture';

export interface GestureMonitorPanelProps {
  isCameraActive: boolean;
  isEnabled: boolean;
  onToggle: () => void;
  telemetry: GestureTelemetrySnapshot;
}

const MOVEMENT_LABELS: Record<GestureMovementLevel, string> = {
  not_measured: 'Sampling...',
  minimal: 'Minimal (Steady)',
  moderate: 'Moderate (Paced)',
  frequent: 'Frequent Motion',
};

export function GestureMonitorPanel({
  isCameraActive,
  isEnabled,
  onToggle,
  telemetry,
}: GestureMonitorPanelProps) {
  const { engineStatus, error, inferenceActive, framesProcessed } = telemetry;

  const statusBadge = () => {
    if (!isCameraActive || !isEnabled) {
      return <Badge variant="neutral" size="sm">Standby</Badge>;
    }
    switch (engineStatus) {
      case 'loading_model':
        return <Badge variant="warning" size="sm" hasDot>Loading Model...</Badge>;
      case 'active':
        return (
          <Badge variant="success" size="sm" hasDot>
            {inferenceActive ? 'Detecting' : 'Warming Up'}
          </Badge>
        );
      case 'error':
      case 'unsupported':
        return <Badge variant="error" size="sm">Unavailable</Badge>;
      default:
        return <Badge variant="neutral" size="sm">Idle</Badge>;
    }
  };

  const hasValidInference = isCameraActive && isEnabled && inferenceActive && framesProcessed > 0;
  const detectedLabel = telemetry.primaryGesture
    ? GESTURE_DISPLAY_LABELS[telemetry.primaryGesture]
    : 'Uncertain / Neutral Posture';

  return (
    <Card className="transition-colors duration-200">
      <CardHeader className="py-2.5 px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
          <Hand className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span>Hand &amp; Gesture Monitor</span>
        </div>
        {statusBadge()}
      </CardHeader>

      <CardContent className="p-4 space-y-3">
        {/* Camera Requirement Notice */}
        {!isCameraActive && (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Enable webcam self-view above to run optional local hand-landmark and gesture detection.
          </p>
        )}

        {/* Model / Runtime Error */}
        {error && (
          <Alert variant="error" title="Gesture Engine Notice">
            <p className="text-[11px]">{error}</p>
          </Alert>
        )}

        {/* Live Inference Telemetry (Displayed ONLY after real frames are processed) */}
        {hasValidInference && (
          <div className="space-y-2.5 animate-fade-in">
            {/* Hand Presence & Count */}
            <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800/90 flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                {telemetry.handsDetectedCount > 0 ? (
                  <Eye className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                )}
                <span>Hands in Frame</span>
              </span>
              <span
                className={`font-semibold tabular-nums transition-colors ${
                  telemetry.handsDetectedCount > 0 ? 'text-emerald-300' : 'text-slate-400'
                }`}
              >
                {telemetry.handsDetectedCount === 0
                  ? 'None Visible'
                  : telemetry.handsDetectedCount === 1
                  ? '1 Hand'
                  : '2 Hands'}
              </span>
            </div>

            {/* Recognized Gesture Pill */}
            <div className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800/90 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Detected Gesture</span>
                {telemetry.primaryGesture && (
                  <span className="font-mono tabular-nums text-cyan-300">
                    {Math.round(telemetry.primaryConfidence * 100)}% conf
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-100">
                <Sparkles
                  className={`w-3.5 h-3.5 shrink-0 ${
                    telemetry.primaryGesture ? 'text-brand-400' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>{detectedLabel}</span>
              </div>
            </div>

            {/* Frame Visibility Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Frame Visibility</span>
                <span className="font-mono tabular-nums text-slate-300">
                  {telemetry.visibilityRatioPercent}%
                </span>
              </div>
              <div
                className="w-full h-1.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden"
                role="progressbar"
                aria-valuenow={telemetry.visibilityRatioPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Hand visibility ratio across processed frames"
              >
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-brand-400 transition-all duration-200"
                  style={{ width: `${telemetry.visibilityRatioPercent}%` }}
                />
              </div>
            </div>

            {/* Movement Level & Interruptions */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800/80">
                <span className="text-slate-500 block text-[10px]">Movement</span>
                <span className="font-medium text-slate-200 mt-0.5 block">
                  {MOVEMENT_LABELS[telemetry.movementLevel]}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800/80">
                <span className="text-slate-500 block text-[10px]">Interruptions</span>
                <span className="font-mono font-medium text-slate-200 tabular-nums mt-0.5 block">
                  {telemetry.interruptionCount}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Loading Model State */}
        {isCameraActive && isEnabled && engineStatus === 'loading_model' && (
          <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300 flex items-center gap-2 animate-fade-in">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-pulse" aria-hidden="true" />
            <span>Initializing local WebAssembly hand-landmark model...</span>
          </div>
        )}

        {/* Toggle Action Button */}
        <Button
          variant={isEnabled ? 'outline' : 'secondary'}
          size="sm"
          className="w-full text-xs"
          onClick={onToggle}
          disabled={!isCameraActive}
          isLoading={isCameraActive && isEnabled && engineStatus === 'loading_model'}
          leftIcon={<Hand className="w-3.5 h-3.5 text-cyan-400" />}
        >
          {isEnabled ? 'Pause Gesture Monitor' : 'Enable Gesture Monitor'}
        </Button>

        {/* Transparent Scope & Privacy Disclosure */}
        <Accordion
          title="Detection Scope &amp; Privacy"
          className="bg-slate-950/60 border-slate-800/80"
        >
          <div className="space-y-2 text-[11px] text-slate-400 leading-relaxed pt-1">
            <p>
              <strong className="text-slate-200">What is measured:</strong> 21 hand landmarks per hand (up to 2 hands), frame visibility, movement displacement, and 7 supported MediaPipe gestures (Open Palm, Closed Fist, Pointing Up, Thumbs Up/Down, Victory, Open Three-Finger).
            </p>
            <p>
              <strong className="text-slate-200">No intent claims:</strong> Never infers emotions, confidence, or personality.
            </p>
            <p className="flex items-start gap-1.5 text-emerald-300/90">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>100% local WASM inference in browser memory. Zero frames recorded or uploaded.</span>
            </p>
          </div>
        </Accordion>
      </CardContent>
    </Card>
  );
}
