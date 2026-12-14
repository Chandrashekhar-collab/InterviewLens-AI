import { RefreshCw, Video, Mic } from 'lucide-react';
import { Button, Select } from '../../components/common';
import { HardwareDeviceOption } from '../../types/hardware';

export interface DeviceSelectorRowProps {
  videoDevices: HardwareDeviceOption[];
  audioDevices: HardwareDeviceOption[];
  selectedCameraId: string;
  selectedMicId: string;
  onCameraChange: (deviceId: string) => void;
  onMicChange: (deviceId: string) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export function DeviceSelectorRow({
  videoDevices,
  audioDevices,
  selectedCameraId,
  selectedMicId,
  onCameraChange,
  onMicChange,
  onRefresh,
  isRefreshing = false,
}: DeviceSelectorRowProps) {
  const cameraOptions =
    videoDevices.length > 0
      ? videoDevices.map((d) => ({ value: d.deviceId, label: d.label }))
      : [{ value: '', label: 'No camera detected / Permission needed' }];

  const micOptions =
    audioDevices.length > 0
      ? audioDevices.map((d) => ({ value: d.deviceId, label: d.label }))
      : [{ value: '', label: 'No microphone detected / Permission needed' }];

  return (
    <div className="rounded-xl bg-slate-900/95 border border-slate-800 shadow-surface-highlight p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/60">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Hardware Input Routing</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Select the physical devices to route to diagnostic tests
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          isLoading={isRefreshing}
          className="w-full sm:w-auto shrink-0"
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          Refresh Devices
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <Video className="w-3.5 h-3.5 text-brand-400" />
            <span className="text-xs font-medium text-slate-300">Selected Video Device</span>
          </div>
          <Select
            options={cameraOptions}
            value={selectedCameraId || (videoDevices[0]?.deviceId ?? '')}
            onChange={(e) => onCameraChange(e.target.value)}
            disabled={videoDevices.length === 0}
            helperText={`${videoDevices.length} camera(s) detected.`}
          />
        </div>

        <div>
          <div className="flex items-center gap-1.5 mb-1.5">
            <Mic className="w-3.5 h-3.5 text-violet-400" />
            <span className="text-xs font-medium text-slate-300">Selected Audio Device</span>
          </div>
          <Select
            options={micOptions}
            value={selectedMicId || (audioDevices[0]?.deviceId ?? '')}
            onChange={(e) => onMicChange(e.target.value)}
            disabled={audioDevices.length === 0}
            helperText={`${audioDevices.length} microphone(s) detected.`}
          />
        </div>
      </div>
    </div>
  );
}
