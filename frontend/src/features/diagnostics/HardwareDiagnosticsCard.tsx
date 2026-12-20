import { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Play,
  Square,
} from 'lucide-react';
import { Button, Alert } from '../../components/common';
import { useMediaDevices } from '../../hooks/useMediaDevices';
import { useCamera } from '../../hooks/useCamera';
import { useMicrophone } from '../../hooks/useMicrophone';
import { CameraPreviewBox } from './CameraPreviewBox';
import { AudioMeterBox } from './AudioMeterBox';
import { DeviceSelectorRow } from './DeviceSelectorRow';
import { DiagnosticChecklist } from './DiagnosticChecklist';
import { DiagnosticCheckItem, OverallReadiness } from '../../types/hardware';

export function HardwareDiagnosticsCard() {
  const {
    supportInfo,
    videoDevices,
    audioDevices,
    refreshDevices,
  } = useMediaDevices();

  const camera = useCamera({ idealWidth: 640, idealHeight: 480, idealFrameRate: 24 });
  const microphone = useMicrophone();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshDevices();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // Compute real-time diagnostic checks
  const checks: DiagnosticCheckItem[] = [
    {
      id: 'browser_support',
      title: 'Browser MediaDevices Support',
      description: 'Verifies navigator.mediaDevices.getUserMedia API is available in this browser.',
      status: supportInfo.isSupported ? 'success' : 'error',
      message: supportInfo.isSupported
        ? 'MediaDevices API is supported.'
        : supportInfo.reason,
    },
    {
      id: 'secure_context',
      title: 'Origin & Context Security',
      description: 'Browser hardware access requires an HTTPS origin or localhost context.',
      status: supportInfo.isSecureContext ? 'success' : 'warning',
      message: supportInfo.isSecureContext
        ? 'Secure context verified (HTTPS / localhost).'
        : 'Insecure origin. Camera and microphone may be blocked by browser policy.',
    },
    {
      id: 'camera_check',
      title: 'Webcam Device & Video Stream',
      description: 'User-initiated verification of video track acquisition and mirror rendering.',
      status:
        camera.status === 'active'
          ? 'success'
          : camera.status === 'denied'
          ? 'error'
          : camera.status === 'checking'
          ? 'warning'
          : 'pending',
      message:
        camera.status === 'active'
          ? `Active (${camera.activeResolution?.width}x${camera.activeResolution?.height} @ 24fps)`
          : camera.status === 'denied'
          ? 'Permission denied. Allow access in your browser address bar.'
          : camera.status === 'checking'
          ? 'Acquiring camera stream...'
          : 'Standby: Click "Start Camera Test" to initiate verification.',
    },
    {
      id: 'microphone_check',
      title: 'Microphone & Acoustic Meter',
      description: 'User-initiated verification of microphone audio capture and Web Audio RMS level metering.',
      status:
        microphone.status === 'active'
          ? 'success'
          : microphone.status === 'denied'
          ? 'error'
          : microphone.status === 'checking'
          ? 'warning'
          : 'pending',
      message:
        microphone.status === 'active'
          ? `Active signal verified (Current volume: ${microphone.audioLevel}%)`
          : microphone.status === 'denied'
          ? 'Permission denied. Allow microphone access in your browser.'
          : microphone.status === 'checking'
          ? 'Connecting to microphone stream...'
          : 'Standby: Click "Start Mic Test" to verify input levels.',
    },
  ];

  // Derive genuine overall readiness
  let overallReadiness: OverallReadiness = 'not_started';
  if (
    !supportInfo.isSupported ||
    camera.status === 'denied' ||
    microphone.status === 'denied' ||
    camera.status === 'error' ||
    microphone.status === 'error' ||
    camera.status === 'unavailable' ||
    microphone.status === 'unavailable'
  ) {
    overallReadiness = 'blocked';
  } else if (camera.status === 'active' && microphone.status === 'active') {
    overallReadiness = 'ready';
  } else if (camera.status === 'active' || microphone.status === 'active') {
    overallReadiness = 'partial';
  } else if (camera.status === 'checking' || microphone.status === 'checking') {
    overallReadiness = 'in_progress';
  }

  const handleStartAll = () => {
    camera.startCamera();
    microphone.startMicrophone();
  };

  const handleStopAll = () => {
    camera.stopCamera();
    microphone.stopMicrophone();
  };

  const readinessBanners = {
    not_started: (
      <div className="p-4 rounded-xl bg-surface-subtle border border-line shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-canvas border border-line flex items-center justify-center text-ink shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink">Diagnostics Standby</h4>
            <p className="text-[11px] text-ink-secondary">
              Hardware tests must be explicitly started by you. No devices will activate automatically.
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleStartAll}
          className="w-full sm:w-auto shrink-0"
          leftIcon={<Play className="w-3.5 h-3.5" />}
        >
          Run Full Pre-Flight Test
        </Button>
      </div>
    ),
    in_progress: (
      <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-canvas border border-[#FDE68A] flex items-center justify-center text-[#D97706] shrink-0">
            <AlertTriangle className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink">Hardware Acquisition In Progress</h4>
            <p className="text-[11px] text-[#92400E]">
              Please respond to any browser permission prompts to allow device testing.
            </p>
          </div>
        </div>
      </div>
    ),
    partial: (
      <div className="p-4 rounded-xl bg-canvas border border-line-strong shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[#D97706] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink">Partial Readiness Verified</h4>
            <p className="text-[11px] text-ink-secondary">
              One device is verified. Start both camera and microphone tests for full studio readiness.
            </p>
          </div>
        </div>
        <Button
          variant="danger"
          size="sm"
          onClick={handleStopAll}
          className="w-full sm:w-auto shrink-0"
          leftIcon={<Square className="w-3.5 h-3.5" />}
        >
          Stop Active Tests
        </Button>
      </div>
    ),
    ready: (
      <div className="p-4 rounded-xl bg-accent-tint border border-accent-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-canvas border border-accent-border flex items-center justify-center text-accent shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink">All Hardware Systems Verified Ready</h4>
            <p className="text-[11px] text-accent-dark">
              Camera preview and microphone level meter verified functional without errors.
            </p>
          </div>
        </div>
        <Button
          variant="danger"
          size="sm"
          onClick={handleStopAll}
          className="w-full sm:w-auto shrink-0"
          leftIcon={<Square className="w-3.5 h-3.5" />}
        >
          Stop All Tests
        </Button>
      </div>
    ),
    blocked: (
      <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-canvas border border-[#FECACA] flex items-center justify-center text-[#DC2626] shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-ink">Hardware Access Blocked</h4>
            <p className="text-[11px] text-[#991B1B]">
              Browser permissions were denied or hardware is in use by another application.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          className="w-full sm:w-auto shrink-0"
        >
          Retry Diagnostics
        </Button>
      </div>
    ),
  };

  return (
    <div className="space-y-6">
      {/* Readiness Status Banner */}
      {readinessBanners[overallReadiness]}

      {/* Privacy Guarantee Notice */}
      <Alert variant="info" title="Zero-Storage Privacy Guarantee">
        Hardware diagnostics run 100% inside your local browser tab. Video feeds and audio signals are never recorded, saved to disk, or transmitted to any server. Stopping the test or closing this page immediately releases your physical devices.
      </Alert>

      {/* Device Routing Selectors */}
      <DeviceSelectorRow
        videoDevices={videoDevices}
        audioDevices={audioDevices}
        selectedCameraId={camera.selectedDeviceId}
        selectedMicId={microphone.selectedDeviceId}
        onCameraChange={camera.changeCamera}
        onMicChange={microphone.changeMicrophone}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      {/* Live Testing Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CameraPreviewBox
          stream={camera.stream}
          status={camera.status}
          error={camera.error}
          resolution={camera.activeResolution}
          onStart={() => camera.startCamera()}
          onStop={camera.stopCamera}
        />

        <AudioMeterBox
          status={microphone.status}
          audioLevel={microphone.audioLevel}
          error={microphone.error}
          onStart={() => microphone.startMicrophone()}
          onStop={microphone.stopMicrophone}
        />
      </div>

      {/* Pre-Flight Checklist */}
      <DiagnosticChecklist items={checks} />
    </div>
  );
}
