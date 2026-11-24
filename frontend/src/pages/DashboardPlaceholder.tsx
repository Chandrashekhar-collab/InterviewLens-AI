import { useState } from 'react';
import {
  Video,
  Presentation,
  BarChart3,
  CheckCircle2,
  HelpCircle,
  Layers,
  Sparkles,
  ArrowRight,
  Stethoscope,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  Input,
  Textarea,
  Select,
  Modal,
  Tooltip,
  Alert,
  PageHeader,
  LoadingSpinner,
  Skeleton,
} from '../components/common';
import { Link } from 'react-router-dom';

export function DashboardPlaceholder() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sampleInput, setSampleInput] = useState('');
  const [sampleError, setSampleError] = useState(false);

  return (
    <div className="space-y-8 animate-fade-in">
      <PageHeader
        title="Candidate Hub & Diagnostics"
        subtitle="Adaptive AI-Based Interview and Presentation Assessment System — Milestone 3 Hardware Readiness Foundation"
        badge={
          <Badge variant="success" size="sm" hasDot>
            Milestone 3 Live
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/diagnostics">
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Stethoscope className="w-4 h-4" />}
              >
                Hardware Pre-Flight
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(true)}
            >
              Test Modal Primitive
            </Button>
          </div>
        }
      />

      {/* Hardware Diagnostics Launch Notice */}
      <Alert
        variant="success"
        title="Hardware Pre-Flight Diagnostics Ready"
      >
        Browser MediaDevices API detection, permission-bound local webcam mirror, and Web Audio RMS level metering are operational. Test your hardware via the{' '}
        <Link to="/diagnostics" className="underline font-semibold hover:text-emerald-300">
          Hardware Pre-Flight Studio
        </Link>{' '}
        or Settings.
      </Alert>

      {/* Quick Launch Cards (Module Navigation) */}
      <section aria-labelledby="modules-heading">
        <h2 id="modules-heading" className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Core Assessment Modules (Planned Workflows)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card variant="interactive">
            <CardHeader>
              <div className="w-9 h-9 rounded-lg bg-indigo-950/80 border border-indigo-800/60 flex items-center justify-center text-brand-400 mb-3">
                <Video className="w-5 h-5" />
              </div>
              <CardTitle>Technical & HR Interview</CardTitle>
              <CardDescription>
                Simulated adaptive interview studio with speech pacing analysis and answer evaluation.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Badge variant="neutral" size="sm">Milestone 4 Target</Badge>
                <Badge variant="default" size="sm">Mock Driven</Badge>
              </div>
            </CardContent>
            <CardFooter>
              <Link to="/interview" className="w-full">
                <Button variant="outline" size="sm" className="w-full justify-between" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Open Module
                </Button>
              </Link>
            </CardFooter>
          </Card>

          <Card variant="interactive">
            <CardHeader>
              <div className="w-9 h-9 rounded-lg bg-violet-950/80 border border-violet-800/60 flex items-center justify-center text-violet-400 mb-3">
                <Presentation className="w-5 h-5" />
              </div>
              <CardTitle>Presentation Rehearsal</CardTitle>
              <CardDescription>
                Slide presentation studio with timing controls, slide pacing, and verbal pause detection.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Badge variant="neutral" size="sm">Milestone 4 Target</Badge>
                <Badge variant="info" size="sm">Observable Metrics</Badge>
              </div>
            </CardContent>
            <CardFooter>
              <Link to="/presentation" className="w-full">
                <Button variant="outline" size="sm" className="w-full justify-between" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Open Module
                </Button>
              </Link>
            </CardFooter>
          </Card>

          <Card variant="interactive">
            <CardHeader>
              <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-800/60 flex items-center justify-center text-emerald-400 mb-3">
                <BarChart3 className="w-5 h-5" />
              </div>
              <CardTitle>Assessment Scorecards</CardTitle>
              <CardDescription>
                Multi-metric performance breakdown using Recharts radar and pacing graphs.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Badge variant="neutral" size="sm">Milestone 5 Target</Badge>
                <Badge variant="success" size="sm">Analytical Review</Badge>
              </div>
            </CardContent>
            <CardFooter>
              <Link to="/reports" className="w-full">
                <Button variant="outline" size="sm" className="w-full justify-between" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Open Module
                </Button>
              </Link>
            </CardFooter>
          </Card>
        </div>
      </section>

      {/* Design System Primitives Showcase */}
      <section aria-labelledby="primitives-heading" className="space-y-6">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-400" />
            <h2 id="primitives-heading" className="text-sm font-semibold text-slate-200">
              Interactive Component Primitives Audit
            </h2>
          </div>
          <span className="text-xs text-slate-500">WCAG 2.1 AA Compliant</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form Primitives */}
          <Card>
            <CardHeader>
              <CardTitle>Form & Input Controls</CardTitle>
              <CardDescription>
                Accessible, label-bound inputs with explicit focus states and error announcements.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Candidate Name"
                placeholder="e.g., Chandrashekhar M D"
                value={sampleInput}
                onChange={(e) => setSampleInput(e.target.value)}
                helperText="Enter your full name for assessment tracking."
                required
              />

              <Select
                label="Assessment Track"
                options={[
                  { value: 'software_engineering', label: 'Software Engineering (Technical)' },
                  { value: 'data_analytics', label: 'Data Analytics & ML' },
                  { value: 'academic_presentation', label: 'Academic Project Defense' },
                ]}
                helperText="Select target role criteria."
              />

              <Textarea
                label="Self-Introduction Note"
                rows={3}
                placeholder="Optional notes or summary..."
                helperText="Used for context initialization."
              />

              <div className="pt-2 flex items-center justify-between">
                <Button
                  variant={sampleError ? 'danger' : 'secondary'}
                  size="sm"
                  onClick={() => setSampleError(!sampleError)}
                >
                  {sampleError ? 'Clear Simulated Error' : 'Trigger Validation Error'}
                </Button>
                {sampleError && (
                  <span className="text-xs text-rose-400 font-medium">
                    Error state active
                  </span>
                )}
              </div>

              {sampleError && (
                <Input
                  label="Response Target URL"
                  value="invalid-uri"
                  readOnly
                  error="Format rejected: Value must be a valid API endpoint."
                />
              )}
            </CardContent>
          </Card>

          {/* Badges, Tooltips & Status Indicators */}
          <Card>
            <CardHeader>
              <CardTitle>Badges, Tooltips & Loading Indicators</CardTitle>
              <CardDescription>
                Visual feedback tokens for telemetry states and asynchronous activities.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Badges */}
              <div>
                <p className="text-xs text-slate-400 mb-2 font-medium">Status Badges</p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="default" hasDot>Primary Brand</Badge>
                  <Badge variant="success" hasDot>Nominal State</Badge>
                  <Badge variant="warning" hasDot>Attention Required</Badge>
                  <Badge variant="error" hasDot>Interrupted</Badge>
                  <Badge variant="info" hasDot>Telemetry</Badge>
                  <Badge variant="neutral">Neutral Tag</Badge>
                </div>
              </div>

              {/* Tooltips */}
              <div>
                <p className="text-xs text-slate-400 mb-2 font-medium">Accessible Tooltips (Hover or Focus with Tab)</p>
                <div className="flex flex-wrap gap-4 items-center">
                  <Tooltip content="Web Speech API is an optional progressive enhancement.">
                    <Button variant="outline" size="sm" rightIcon={<HelpCircle className="w-3.5 h-3.5 text-slate-400" />}>
                      Speech STT Policy
                    </Button>
                  </Tooltip>

                  <Tooltip content="Estimated geometric angle. Does not measure psychological confidence.">
                    <Button variant="outline" size="sm" rightIcon={<Sparkles className="w-3.5 h-3.5 text-brand-400" />}>
                      Head Pose Metric
                    </Button>
                  </Tooltip>
                </div>
              </div>

              {/* Loading & Skeletons */}
              <div>
                <p className="text-xs text-slate-400 mb-2 font-medium">Loading Skeletons & Spinners</p>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <LoadingSpinner size="sm" label="Fetching telemetry" />
                    <span className="text-xs text-slate-400">Loading discrete telemetry sample...</span>
                  </div>
                  <Skeleton variant="rectangular" className="h-8 w-full" />
                  <Skeleton variant="text" className="w-3/4" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Modal Dialog Primitive Verification */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Design System Dialog Primitive"
        description="Verified with focus trap, escape key dismissal, and backdrop blur."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Confirm Verification
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs text-slate-300">
          <p>
            This modal demonstrates the foundational dialog container to be used for hardware pre-flight checks (Milestone 3) and session conclusion confirmations.
          </p>
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg text-slate-400">
            <p className="font-semibold text-slate-200 mb-1">Accessibility Highlights:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Traps keyboard focus inside the dialog while open.</li>
              <li>Dismisses upon pressing the <kbd className="px-1 py-0.5 bg-slate-800 rounded text-slate-200">Escape</kbd> key.</li>
              <li>Locks body scrolling to prevent background scroll jumping.</li>
            </ul>
          </div>
        </div>
      </Modal>
    </div>
  );
}
