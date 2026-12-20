import React from 'react';
import { Mic, MicOff, Volume2, ShieldCheck } from 'lucide-react';
import { Button, Badge, Alert, AudioLevelBars } from '../../components/common';
import { HardwareDeviceStatus, HardwareError } from '../../types/hardware';

export interface AudioMeterBoxProps {
  status: HardwareDeviceStatus;
  audioLevel: number;
  error: HardwareError | null;
  onStart: () => void;
  onStop: () => void;
}

export function AudioMeterBox({
  status,
  audioLevel,
  error,
  onStart,
  onStop,
}: AudioMeterBoxProps) {
  const statusBadges: Record<HardwareDeviceStatus, React.ReactNode> = {
    idle: <Badge variant="neutral">Standby</Badge>,
    checking: <Badge variant="warning" hasDot>Connecting...</Badge>,
    active: <Badge variant="success" hasDot>Mic Active</Badge>,
    denied: <Badge variant="error" hasDot>Permission Denied</Badge>,
    unavailable: <Badge variant="error">Device Unavailable</Badge>,
    error: <Badge variant="error">Hardware Error</Badge>,
  };

  const isLevelActive = status === 'active' && audioLevel > 5;

  return (
    <div className="rounded-xl bg-canvas border border-line shadow-card p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-accent" />
            <h3 className="text-sm font-semibold text-ink">Microphone Diagnostics</h3>
          </div>
          {statusBadges[status]}
        </div>

        {/* Meter Window */}
        <div className="rounded-lg bg-surface-subtle border border-line p-4 mb-3 flex flex-col justify-center min-h-[140px]">
          {status === 'active' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-ink">
                <span className="flex items-center gap-1.5 font-medium">
                  <Volume2 className={`w-4 h-4 ${isLevelActive ? 'text-accent' : 'text-ink-secondary'}`} />
                  Input Signal Level
                </span>
                <span className="font-mono tabular-nums text-ink font-medium">{audioLevel}%</span>
              </div>

              {/* Reactive RMS Segmented Visualizer (Strict real-data driven) */}
              <AudioLevelBars level={audioLevel} barCount={16} />

              <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                <span>Silent (0%)</span>
                <span>Normal Voice (20-60%)</span>
                <span>Peak (100%)</span>
              </div>

              <div className="p-2 rounded bg-canvas border border-line text-[11px] text-ink-secondary flex items-center justify-between">
                <span>Signal Status:</span>
                <span className={isLevelActive ? 'text-accent-dark font-semibold' : 'text-ink-secondary'}>
                  {isLevelActive ? 'Voice Detected' : 'Listening (Speak to test)'}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center text-ink-secondary py-4">
              <MicOff className="w-10 h-10 mb-2 stroke-[1.5]" aria-hidden="true" />
              <p className="text-xs font-medium text-ink">Microphone test inactive</p>
              <p className="text-[11px] text-ink-secondary mt-0.5">
                Click "Start Mic Test" to verify acoustic input levels
              </p>
            </div>
          )}

          <div className="mt-3 pt-2 border-t border-line flex items-center justify-end gap-1 text-[10px] text-ink-secondary">
            <ShieldCheck className="w-3 h-3 text-accent" />
            <span>Local Web Audio RMS Meter (No Audio Recorded)</span>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <Alert variant="error" title={error.message} className="mb-3">
            <p className="text-[11px] text-ink/85 mt-0.5">
              <span className="font-semibold text-[#B91C1C]">Action:</span> {error.recoveryAction}
            </p>
          </Alert>
        )}
      </div>

      {/* Control Actions */}
      <div className="flex items-center gap-2 pt-2 border-t border-line">
        {status === 'active' ? (
          <Button
            variant="danger"
            size="sm"
            onClick={onStop}
            className="w-full"
            leftIcon={<MicOff className="w-3.5 h-3.5" />}
          >
            Stop Mic Test
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={onStart}
            isLoading={status === 'checking'}
            className="w-full"
            leftIcon={<Mic className="w-3.5 h-3.5" />}
          >
            Start Mic Test
          </Button>
        )}
      </div>
    </div>
  );
}
