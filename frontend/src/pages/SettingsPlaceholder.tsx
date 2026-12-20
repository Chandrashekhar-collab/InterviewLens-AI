import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Stethoscope, Cpu, ShieldCheck, Globe, RefreshCw } from 'lucide-react';
import {
  Alert,
  Button,
  Badge,
  PageHeader,
  Accordion,
  LoadingSpinner,
} from '../components/common';
import { HardwareDiagnosticsCard } from '../features/diagnostics';
import { apiConfig, checkBackendHealth, toNormalizedApiError } from '../services/api';
import type { BackendHealthResponse, NormalizedApiError } from '../types/api';

type HealthStatus = 'idle' | 'checking' | 'connected' | 'degraded' | 'unavailable';

export function SettingsPlaceholder() {
  const [healthStatus, setHealthStatus] = useState<HealthStatus>('idle');
  const [healthData, setHealthData] = useState<BackendHealthResponse | null>(null);
  const [healthError, setHealthError] = useState<NormalizedApiError | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const runHealthCheck = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setHealthStatus('checking');
    setHealthError(null);

    try {
      const result = await checkBackendHealth({ signal: controller.signal });
      if (controller.signal.aborted) return;

      setHealthData(result);
      setHealthStatus(result.status === 'healthy' ? 'connected' : 'degraded');
      setLastCheckedAt(new Date().toLocaleTimeString());
    } catch (error) {
      if (controller.signal.aborted) return;

      const normalized = toNormalizedApiError(error);
      setHealthData(null);
      setHealthError(normalized);
      setHealthStatus('unavailable');
      setLastCheckedAt(new Date().toLocaleTimeString());
    }
  }, []);

  useEffect(() => {
    void runHealthCheck();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [runHealthCheck]);

  const connectionBadge = (() => {
    switch (healthStatus) {
      case 'checking':
        return <Badge variant="info" size="sm">Checking…</Badge>;
      case 'connected':
        return <Badge variant="success" size="sm" hasDot>Backend Connected</Badge>;
      case 'degraded':
        return <Badge variant="warning" size="sm" hasDot>Backend Degraded</Badge>;
      case 'unavailable':
        return <Badge variant="error" size="sm" hasDot>Backend Unavailable</Badge>;
      default:
        return <Badge variant="neutral" size="sm">Not Checked</Badge>;
    }
  })();

  return (
    <div className="space-y-8 animate-fade-up">
      <PageHeader
        title="Hardware Diagnostics &amp; System Settings"
        subtitle="Manage device permissions, test camera/microphone inputs, and inspect browser capabilities"
        badge={
          <Badge variant="success" size="sm" hasDot>
            Diagnostics Live
          </Badge>
        }
        actions={
          <Link to="/">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Back to Dashboard
            </Button>
          </Link>
        }
      />

      {/* Live Hardware Pre-Flight Diagnostics Section */}
      <section aria-labelledby="hardware-diagnostics-heading">
        <div className="flex items-center gap-2 mb-4">
          <Stethoscope className="w-4 h-4 text-accent" aria-hidden="true" />
          <h2 id="hardware-diagnostics-heading" className="text-sm font-semibold text-ink">
            Hardware Readiness &amp; Pre-Flight Diagnostics
          </h2>
        </div>
        <HardwareDiagnosticsCard />
      </section>

      {/* Expandable System & Privacy Configuration Sections */}
      <section aria-labelledby="environment-heading" className="pt-6 border-t border-line space-y-4">
        <h2 id="environment-heading" className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
          Environment, Privacy &amp; Compatibility
        </h2>

        <div className="space-y-3">
          <Accordion
            title="Environment &amp; Backend Connection"
            subtitle="Configured frontend runtime mode and live unauthenticated backend health check"
            icon={<Cpu className="w-4 h-4" aria-hidden="true" />}
            badge={connectionBadge}
            defaultOpen
          >
            <div className="space-y-3 text-xs text-ink-secondary pt-2">
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 rounded-lg bg-surface-subtle border border-line">
                  <span className="font-medium text-ink">Runtime Mode:</span>
                  <span className={apiConfig.useMock ? 'text-accent-dark font-mono break-all font-medium' : 'text-ink font-mono break-all font-semibold'}>
                    VITE_USE_MOCK = {String(apiConfig.useMock)} ({apiConfig.useMock ? 'Mock Default Active' : 'Live Mode Flagged'})
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 rounded-lg bg-surface-subtle border border-line">
                  <span className="font-medium text-ink">Configured API Base URL:</span>
                  <span className="text-ink font-mono break-all">{apiConfig.apiBaseUrl}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg bg-surface-subtle border border-line">
                  <div className="space-y-0.5">
                    <span className="font-medium text-ink block">Backend Health Status (`/health`):</span>
                    {lastCheckedAt && (
                      <span className="text-[11px] text-ink-secondary block">
                        Last checked at {lastCheckedAt}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    {healthStatus === 'checking' ? (
                      <LoadingSpinner size="sm" label="Checking backend health…" />
                    ) : (
                      connectionBadge
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void runHealthCheck();
                      }}
                      disabled={healthStatus === 'checking'}
                      leftIcon={
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${healthStatus === 'checking' ? 'animate-spin' : ''}`}
                        />
                      }
                    >
                      Retry
                    </Button>
                  </div>
                </div>
              </div>

              {healthData && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 p-3 rounded-lg bg-surface-subtle border border-line">
                  <div>
                    <span className="text-[11px] text-ink-secondary block">Service</span>
                    <span className="text-ink font-mono font-medium">{healthData.app_name}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-secondary block">Version / Env</span>
                    <span className="text-ink font-mono font-medium">
                      v{healthData.version} ({healthData.environment})
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-secondary block">API Status</span>
                    <span className={healthData.status === 'healthy' ? 'text-accent-dark font-mono font-semibold' : 'text-[#B45309] font-mono font-semibold'}>
                      {healthData.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-secondary block">Database</span>
                    <span className={healthData.database === 'connected' ? 'text-accent-dark font-mono font-semibold' : 'text-[#B45309] font-mono font-semibold'}>
                      {healthData.database}
                    </span>
                  </div>
                </div>
              )}

              {healthError && (
                <Alert
                  variant="error"
                  title={`Backend unreachable (${healthError.code})`}
                >
                  {healthError.message} Verify that the backend server is running and reachable at{' '}
                  <span className="font-mono break-all">{apiConfig.healthUrl}</span>.
                </Alert>
              )}
            </div>
          </Accordion>

          <Accordion
            title="Privacy, Storage &amp; Hardware Policy"
            subtitle="Separates Local Mock Mode guarantees from Authenticated Live Backend Sync behavior"
            icon={<ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />}
            badge={<Badge variant="info" size="sm">Opt-In Hardware</Badge>}
          >
            <div className="space-y-4 text-xs text-ink-secondary pt-2 leading-relaxed">
              <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-1.5">
                <h3 className="font-semibold text-ink">Local Mock Mode</h3>
                <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                  <li>Session answers, slide notes, and pacing metrics remain local in volatile browser memory with no backend session persistence.</li>
                  <li>No <span className="font-mono text-ink">MediaRecorder</span> audio upload is used in Local Mock Mode.</li>
                  <li>Local Web Audio microphone RMS metering and optional browser Web Speech dictation remain available on explicit user action.</li>
                </ul>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-1.5">
                <h3 className="font-semibold text-ink">Authenticated Live Backend Sync</h3>
                <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                  <li>Interview and presentation sessions, answer evaluations, and assessment reports are persisted by the authenticated backend.</li>
                  <li>Camera access is strictly opt-in for local computer-vision telemetry; raw video frames are never recorded or uploaded.</li>
                  <li>Per-question interview audio recording (<span className="font-mono text-ink">MediaRecorder</span>) is optional, requires explicit user action, and uploads only after clicking Upload &amp; Analyze Audio.</li>
                  <li>Presentation presenter notes remain local in browser memory, and presentation audio upload is not supported.</li>
                </ul>
              </div>
            </div>
          </Accordion>

          <Accordion
            title="Browser API Compatibility Notes"
            subtitle="MediaDevices hardware support and optional Web Speech API engine caveats"
            icon={<Globe className="w-4 h-4 text-ink" aria-hidden="true" />}
          >
            <div className="space-y-2.5 text-xs text-ink-secondary pt-2 leading-relaxed">
              <p>
                <strong className="text-ink">Camera &amp; Microphone (`MediaDevices`):</strong> Supported across modern Chrome, Edge, and Firefox on `localhost` or HTTPS origins.
              </p>
              <p>
                <strong className="text-ink">Optional Voice Dictation (`Web Speech API`):</strong> Progressive enhancement available primarily in Chromium-based browsers (Chrome/Edge) and may depend on browser/vendor speech services. Full keyboard text entry always remains active as the primary input method.
              </p>
            </div>
          </Accordion>
        </div>
      </section>
    </div>
  );
}
