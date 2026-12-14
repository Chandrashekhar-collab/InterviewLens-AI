import React, { useEffect, useRef } from 'react';
import { Camera, CameraOff, ShieldCheck } from 'lucide-react';
import { Button, Badge, Alert } from '../../components/common';
import { HardwareDeviceStatus, HardwareError } from '../../types/hardware';

export interface CameraPreviewBoxProps {
  stream: MediaStream | null;
  status: HardwareDeviceStatus;
  error: HardwareError | null;
  resolution: { width: number; height: number } | null;
  onStart: () => void;
  onStop: () => void;
}

export function CameraPreviewBox({
  stream,
  status,
  error,
  resolution,
  onStart,
  onStop,
}: CameraPreviewBoxProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  // Attach stream to video element when available
  useEffect(() => {
    if (videoRef.current) {
      if (stream) {
        videoRef.current.srcObject = stream;
      } else {
        videoRef.current.srcObject = null;
      }
    }
  }, [stream]);

  const statusBadges: Record<HardwareDeviceStatus, React.ReactNode> = {
    idle: <Badge variant="neutral">Standby</Badge>,
    checking: <Badge variant="warning" hasDot>Connecting...</Badge>,
    active: <Badge variant="success" hasDot>Camera Active</Badge>,
    denied: <Badge variant="error" hasDot>Permission Denied</Badge>,
    unavailable: <Badge variant="error">Device Unavailable</Badge>,
    error: <Badge variant="error">Hardware Error</Badge>,
  };

  return (
    <div className="rounded-xl bg-slate-900/95 border border-slate-800 shadow-surface-highlight p-5 flex flex-col justify-between transition-colors duration-200">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-brand-400" />
            <h3 className="text-sm font-semibold text-slate-100">Camera Diagnostics</h3>
          </div>
          {statusBadges[status]}
        </div>

        {/* Viewfinder Window */}
        <div className="relative aspect-video w-full rounded-lg bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center mb-3">
          {status === 'active' && stream ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover transform -scale-x-100 animate-fade-in" // Mirror local preview
              aria-label="Local webcam live diagnostic preview"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500">
              <CameraOff className="w-10 h-10 mb-2 stroke-[1.5]" aria-hidden="true" />
              <p className="text-xs font-medium text-slate-400">Camera preview inactive</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click "Start Camera Test" to verify your webcam feed
              </p>
            </div>
          )}

          {/* Active Feed Badges Overlay */}
          {status === 'active' && resolution && (
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 bg-slate-950/80 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] text-slate-300 border border-slate-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{resolution.width}×{resolution.height}</span>
            </div>
          )}

          <div className="absolute top-2 right-2 flex items-center gap-1 bg-slate-950/80 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] text-slate-400 border border-slate-800">
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            <span>Local Mirror (No Recording)</span>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <Alert variant="error" title={error.message} className="mb-3">
            <p className="text-[11px] text-slate-300 mt-0.5">
              <span className="font-semibold text-rose-300">Action:</span> {error.recoveryAction}
            </p>
          </Alert>
        )}
      </div>

      {/* Control Actions */}
      <div className="flex items-center gap-2 pt-2 border-t border-slate-800/60">
        {status === 'active' ? (
          <Button
            variant="danger"
            size="sm"
            onClick={onStop}
            className="w-full"
            leftIcon={<CameraOff className="w-3.5 h-3.5" />}
          >
            Stop Camera Test
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={onStart}
            isLoading={status === 'checking'}
            className="w-full"
            leftIcon={<Camera className="w-3.5 h-3.5" />}
          >
            Start Camera Test
          </Button>
        )}
      </div>
    </div>
  );
}
