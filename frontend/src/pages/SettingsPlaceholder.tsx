import { Link } from 'react-router-dom';
import { ArrowLeft, Stethoscope } from 'lucide-react';
import {
  Button,
  Badge,
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '../components/common';
import { HardwareDiagnosticsCard } from '../features/diagnostics';

export function SettingsPlaceholder() {
  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title="Hardware Diagnostics & System Settings"
        subtitle="Manage device permissions, test camera/microphone inputs, and inspect browser capabilities"
        badge={
          <Badge variant="success" size="sm" hasDot>
            Milestone 3 Live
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
          <Stethoscope className="w-4 h-4 text-brand-400" />
          <h2 id="hardware-diagnostics-heading" className="text-sm font-semibold text-slate-200">
            Hardware Readiness & Pre-Flight Diagnostics
          </h2>
        </div>
        <HardwareDiagnosticsCard />
      </section>

      {/* Simulation Engine & Environment Configuration */}
      <section aria-labelledby="environment-heading" className="pt-4 border-t border-slate-800/60">
        <h2 id="environment-heading" className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Environment & Engine Settings
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Local Client Configuration</CardTitle>
            <CardDescription>
              Status of the offline mock simulation engine and environment variables.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-slate-400">
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-950/60 border border-slate-800">
              <span className="font-medium text-slate-200">Simulation Engine Mode:</span>
              <span className="text-emerald-400 font-mono">VITE_USE_MOCK = true (Active)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-950/60 border border-slate-800">
              <span className="font-medium text-slate-200">Shared API Contract:</span>
              <span className="text-slate-300 font-mono">docs/api-contract.md (v0.1.0-draft)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-950/60 border border-slate-800">
              <span className="font-medium text-slate-200">Target Backend Origin:</span>
              <span className="text-slate-400 font-mono">http://localhost:8000/api/v1 (Deferred to M7)</span>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
