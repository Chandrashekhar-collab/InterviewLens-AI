import { Link } from 'react-router-dom';
import { ArrowLeft, Stethoscope, Cpu, ShieldCheck, Globe } from 'lucide-react';
import {
  Button,
  Badge,
  PageHeader,
  Accordion,
} from '../components/common';
import { HardwareDiagnosticsCard } from '../features/diagnostics';

export function SettingsPlaceholder() {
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
          <Stethoscope className="w-4 h-4 text-brand-400" aria-hidden="true" />
          <h2 id="hardware-diagnostics-heading" className="text-sm font-semibold text-slate-200">
            Hardware Readiness &amp; Pre-Flight Diagnostics
          </h2>
        </div>
        <HardwareDiagnosticsCard />
      </section>

      {/* Expandable System & Privacy Configuration Sections */}
      <section aria-labelledby="environment-heading" className="pt-4 border-t border-slate-800/60 space-y-4">
        <h2 id="environment-heading" className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
          Environment, Privacy &amp; Compatibility
        </h2>

        <div className="space-y-3">
          <Accordion
            title="Local Client Configuration"
            subtitle="Status of the local mock simulation engine and deferred API integration boundary"
            icon={<Cpu className="w-4 h-4" aria-hidden="true" />}
            badge={<Badge variant="default" size="sm">Client Mode</Badge>}
            defaultOpen
          >
            <div className="space-y-2.5 text-xs text-slate-400 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 rounded-lg bg-slate-950/70 border border-slate-800">
                <span className="font-medium text-slate-200">Simulation Engine Mode:</span>
                <span className="text-emerald-400 font-mono break-all">VITE_USE_MOCK = true (Active)</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 rounded-lg bg-slate-950/70 border border-slate-800">
                <span className="font-medium text-slate-200">Shared API Contract:</span>
                <span className="text-slate-300 font-mono break-all">docs/api-contract.md (v0.1.0-draft)</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 rounded-lg bg-slate-950/70 border border-slate-800">
                <span className="font-medium text-slate-200">Target Backend Origin:</span>
                <span className="text-slate-400 font-mono break-all">http://localhost:8000/api/v1 (Deferred)</span>
              </div>
            </div>
          </Accordion>

          <Accordion
            title="Zero-Storage Privacy &amp; Hardware Policy"
            subtitle="How InterviewLens AI handles webcam streams, microphone audio, and typed answers"
            icon={<ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />}
            badge={<Badge variant="success" size="sm">Opt-In Only</Badge>}
          >
            <ul className="list-disc pl-4 space-y-2 text-xs text-slate-300 pt-2 leading-relaxed">
              <li>Camera and microphone streams never start automatically on page load.</li>
              <li>No video or audio frames are recorded (`MediaRecorder` is never used) or uploaded to external servers.</li>
              <li>Microphone RMS level metering connects strictly to a local Web Audio `AnalyserNode`, preventing speaker feedback loops.</li>
              <li>Session answers and presentation pacing metrics exist solely in volatile React memory and clear on navigation or restart.</li>
            </ul>
          </Accordion>

          <Accordion
            title="Browser API Compatibility Notes"
            subtitle="MediaDevices hardware support and optional Web Speech API engine caveats"
            icon={<Globe className="w-4 h-4 text-cyan-400" aria-hidden="true" />}
          >
            <div className="space-y-2.5 text-xs text-slate-300 pt-2 leading-relaxed">
              <p>
                <strong className="text-slate-100">Camera &amp; Microphone (`MediaDevices`):</strong> Supported across modern Chrome, Edge, and Firefox on `localhost` or HTTPS origins.
              </p>
              <p>
                <strong className="text-slate-100">Optional Voice Dictation (`Web Speech API`):</strong> Progressive enhancement available primarily in Chromium-based browsers (Chrome/Edge) and may depend on browser/vendor speech services. Full keyboard text entry always remains active as the primary input method.
              </p>
            </div>
          </Accordion>
        </div>
      </section>
    </div>
  );
}
