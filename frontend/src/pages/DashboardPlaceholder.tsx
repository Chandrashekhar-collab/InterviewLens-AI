import { useState, useMemo } from 'react';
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
  ShieldCheck,
  Sliders,
  Clock,
  Settings,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Input,
  Textarea,
  Select,
  Modal,
  Tooltip,
  LoadingSpinner,
  Skeleton,
  Accordion,
} from '../components/common';
import { Link } from 'react-router-dom';
import { DashboardHeroVisual } from '../features/dashboard';
import { checkMediaDevicesSupport } from '../services/hardware/hardwareUtils';

export function DashboardPlaceholder() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sampleInput, setSampleInput] = useState('');
  const [sampleError, setSampleError] = useState(false);

  // Synchronous browser API check only (never activates hardware or prompts user)
  const mediaSupport = useMemo(() => checkMediaDevicesSupport(), []);

  const modules = [
    {
      id: 'interview',
      title: 'Interview Practice',
      description:
        'Practice curated technical, behavioral, and problem-solving prompts with monotonic per-question timing, hints, and keyboard/optional speech input.',
      icon: Video,
      accentBar: 'from-brand-500 to-indigo-400',
      iconBox: 'bg-brand-500/10 border-brand-400/25 text-brand-300',
      statusLabel: 'Live Studio',
      statusDot: 'bg-emerald-400',
      statusText: 'text-emerald-300',
      highlights: ['20-prompt local bank', 'Optional Web Speech STT', 'Opt-in mirror & RMS meter'],
      to: '/interview',
      cta: 'Start Interview',
      stagger: 'stagger-1',
    },
    {
      id: 'presentation',
      title: 'Presentation Rehearsal',
      description:
        'Rehearse custom slide outlines with a precision digital stopwatch, automated warning boundaries, and actual slide coverage summaries.',
      icon: Presentation,
      accentBar: 'from-violet-500 to-cyan-400',
      iconBox: 'bg-violet-500/10 border-violet-400/25 text-violet-300',
      statusLabel: 'Live Studio',
      statusDot: 'bg-emerald-400',
      statusText: 'text-emerald-300',
      highlights: ['Editable slide teleprompter', 'Under/overtime variance', 'Opt-in presenter tools'],
      to: '/presentation',
      cta: 'Start Rehearsal',
      stagger: 'stagger-2',
    },
    {
      id: 'reports',
      title: 'Assessment Reports',
      description:
        'Planned multi-session analytics and historical scorecard comparisons. Immediate volatile summaries currently display right after each completed run.',
      icon: BarChart3,
      accentBar: 'from-slate-600 to-slate-500',
      iconBox: 'bg-slate-800/80 border-white/10 text-slate-300',
      statusLabel: 'Planned (Milestone 5)',
      statusDot: 'bg-amber-400',
      statusText: 'text-amber-300',
      highlights: ['Persisted history pending', 'Observable WPM spec', 'Zero simulated scores'],
      to: '/reports',
      cta: 'View Specification',
      stagger: 'stagger-3',
    },
  ];

  const workflowSteps = [
    {
      step: '01',
      title: 'Pre-Flight Diagnostics',
      availability: 'Available Now',
      availabilityStyle: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25',
      description:
        'Explicitly test webcam feed and Web Audio RMS microphone levels in your browser without recording.',
      link: '/diagnostics',
      linkLabel: 'Check Hardware',
    },
    {
      step: '02',
      title: 'Studio Rehearsal',
      availability: 'Available Now',
      availabilityStyle: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25',
      description:
        'Complete a timed Interview or Presentation session using local prompts, slide notes, and optional voice input.',
      link: '/interview',
      linkLabel: 'Enter Studio',
    },
    {
      step: '03',
      title: 'Assessment Summary',
      availability: 'In-Session Live • History M5',
      availabilityStyle: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/25',
      description:
        'Review immediate word counts, durations, and slide coverage at session end; longitudinal charts arrive in Milestone 5.',
      link: '/reports',
      linkLabel: 'View Spec',
    },
  ];

  return (
    <div className="space-y-10 sm:space-y-12 pb-4">
      {/* HERO SECTION */}
      <section aria-labelledby="hero-heading" className="pt-1 sm:pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Narrative & CTAs */}
          <div className="lg:col-span-7 space-y-5 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-elevated border border-white/[0.08] text-[11px] font-medium text-slate-300 shadow-surface-highlight">
              <Sparkles className="w-3.5 h-3.5 text-brand-400" aria-hidden="true" />
              <span>Adaptive AI-Based Interview &amp; Presentation Assessment</span>
            </div>

            <h1
              id="hero-heading"
              className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-white leading-[1.12]"
            >
              Structured practice for{' '}
              <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 bg-[length:200%_auto] animate-gradient-pan bg-clip-text text-transparent">
                high-stakes interviews &amp; presentations.
              </span>
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-300/90 leading-relaxed max-w-xl">
              Rehearse technical prompts and slide decks with precision timing, real-time microphone RMS checks, and opt-in camera self-view—designed around observable delivery metrics and zero media storage.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/interview">
                <Button
                  variant="primary"
                  size="lg"
                  className="group shadow-subtle-glow"
                  rightIcon={
                    <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  }
                >
                  Start Interview
                </Button>
              </Link>

              <Link to="/presentation">
                <Button
                  variant="secondary"
                  size="lg"
                  className="bg-surface-elevated hover:bg-surface-subtle border-white/[0.1]"
                  leftIcon={<Presentation className="w-4 h-4 text-cyan-400" />}
                >
                  Presentation Rehearsal
                </Button>
              </Link>

              <Link
                to="/diagnostics"
                className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-slate-400 hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-lg"
              >
                <Stethoscope className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                <span>Hardware Pre-Flight</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right Animated Assessment Lens Visual */}
          <div className="lg:col-span-5">
            <DashboardHeroVisual />
          </div>
        </div>
      </section>

      {/* CORE ASSESSMENT MODULES */}
      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="modules-heading"
              className="text-xs font-semibold text-brand-300 uppercase tracking-wider"
            >
              Assessment Studios
            </h2>
            <p className="text-lg sm:text-xl font-semibold text-white tracking-tight mt-0.5">
              Choose a practice or evaluation workspace
            </p>
          </div>
          <span className="text-xs text-slate-400">
            Immediate summaries on completion • Persisted reports planned M5
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card
                key={mod.id}
                variant="interactive"
                className={`group relative overflow-hidden flex flex-col justify-between animate-fade-up ${mod.stagger}`}
              >
                {/* Top subtle gradient accent hairline */}
                <div
                  aria-hidden="true"
                  className={`h-[2px] w-full bg-gradient-to-r ${mod.accentBar} opacity-75 group-hover:opacity-100 transition-opacity`}
                />

                <div className="p-5 sm:p-6 space-y-4 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${mod.iconBox}`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-canvas/80 border border-white/[0.06] text-[11px] font-medium">
                      <span className={`w-1.5 h-1.5 rounded-full ${mod.statusDot}`} aria-hidden="true" />
                      <span className={mod.statusText}>{mod.statusLabel}</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-white tracking-tight">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {mod.description}
                    </p>
                  </div>

                  <ul className="space-y-1.5 pt-1">
                    {mod.highlights.map((point) => (
                      <li
                        key={point}
                        className="flex items-center gap-2 text-[11px] text-slate-300"
                      >
                        <span className="w-1 h-1 rounded-full bg-slate-500 shrink-0" aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-white/[0.06]">
                  <Link to={mod.to} className="block">
                    <Button
                      variant={mod.id === 'reports' ? 'ghost' : 'outline'}
                      size="sm"
                      className="w-full justify-between border-white/[0.08] bg-canvas/50 hover:bg-surface-subtle group-hover:border-white/[0.16]"
                      rightIcon={
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                      }
                    >
                      {mod.cta}
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* TRUTHFUL HARDWARE READINESS & WORKFLOW PIPELINE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Hardware Readiness Panel (5 cols) */}
        <section
          aria-labelledby="readiness-heading"
          className="lg:col-span-5 flex flex-col"
        >
          <div className="h-full rounded-2xl bg-surface-card border border-white/[0.08] shadow-surface-highlight p-5 sm:p-6 flex flex-col justify-between space-y-5 animate-fade-up stagger-2">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
                    <Stethoscope className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 id="readiness-heading" className="text-sm font-semibold text-white">
                      Hardware Readiness
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Opt-in device check required before studio media use
                    </p>
                  </div>
                </div>
              </div>

              {/* Truthful Status Matrix */}
              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-canvas/80 border border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-300">Browser MediaDevices API</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      mediaSupport.isSupported ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {mediaSupport.isSupported ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Supported</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Unsupported</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-canvas/80 border border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-300">Origin Context Security</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      mediaSupport.isSecureContext ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{mediaSupport.isSecureContext ? 'Secure Context' : 'Unverified Origin'}</span>
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-canvas/80 border border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-300">Webcam &amp; Microphone</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                    <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>Not Tested (Standby)</span>
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Devices remain completely idle until you run an interactive diagnostic test or enable self-view inside a studio.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/[0.06]">
              <Link to="/diagnostics" className="flex-1 min-w-[150px]">
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  leftIcon={<Stethoscope className="w-3.5 h-3.5" />}
                >
                  Open Diagnostics
                </Button>
              </Link>
              <Link to="/settings">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-white/[0.08]"
                  leftIcon={<Settings className="w-3.5 h-3.5" />}
                >
                  Settings
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Connected Workflow Visualization (7 cols) */}
        <section
          aria-labelledby="workflow-heading"
          className="lg:col-span-7 flex flex-col"
        >
          <div className="h-full rounded-2xl bg-surface-card border border-white/[0.08] shadow-surface-highlight p-5 sm:p-6 flex flex-col justify-between space-y-5 animate-fade-up stagger-3">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <h2 id="workflow-heading" className="text-sm font-semibold text-white">
                    Assessment Pipeline
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    End-to-end session flow distinguishing active tools from Milestone 5 scope
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  3-Stage Flow
                </span>
              </div>

              {/* Connected Timeline Steps */}
              <div className="relative space-y-4">
                {/* Vertical connector line */}
                <div
                  aria-hidden="true"
                  className="absolute left-[15px] top-4 bottom-4 w-px bg-gradient-to-b from-cyan-500/40 via-brand-500/40 to-slate-700/40"
                />

                {workflowSteps.map((item) => (
                  <div
                    key={item.step}
                    className="relative flex items-start gap-4 group"
                  >
                    <div className="relative z-10 w-8 h-8 rounded-full bg-surface-elevated border border-white/[0.12] flex items-center justify-center text-[11px] font-mono font-bold text-brand-300 shrink-0 transition-colors group-hover:border-brand-400/50 group-hover:text-white">
                      {item.step}
                    </div>

                    <div className="flex-1 rounded-xl bg-canvas/75 border border-white/[0.06] p-3.5 transition-colors duration-150 group-hover:border-white/[0.12]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold text-slate-100">
                          {item.title}
                        </h3>
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${item.availabilityStyle}`}
                        >
                          {item.availability}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {item.description}
                      </p>
                      <div className="mt-2">
                        <Link
                          to={item.link}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-300 hover:text-brand-200 transition-colors"
                        >
                          <span>{item.linkLabel}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* SUPPORTING DEVELOPER / ACCESSIBILITY VERIFICATION SECTION */}
      <section aria-labelledby="primitives-heading">
        <Accordion
          title="UI Verification &amp; Component Testing Tools"
          subtitle="Accessible modal focus-trap test, form validation trigger, keyboard tooltips, and loading primitives"
          icon={<Layers className="w-4 h-4" aria-hidden="true" />}
          badge={
            <div className="flex items-center gap-2">
              <Badge variant="neutral" size="sm">
                Verification Utility
              </Badge>
            </div>
          }
        >
          <div id="primitives-heading" className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            {/* Form Primitives */}
            <Card>
              <CardHeader>
                <CardTitle>Form &amp; Input Controls</CardTitle>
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

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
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

            {/* Badges, Tooltips, Modal & Loading Indicators */}
            <Card>
              <CardHeader>
                <CardTitle>Badges, Tooltips, Modal &amp; Loading States</CardTitle>
                <CardDescription>
                  Visual feedback primitives for telemetry states and dialog accessibility verification.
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

                {/* Tooltips & Modal Verification */}
                <div>
                  <p className="text-xs text-slate-400 mb-2 font-medium">
                    Accessible Tooltips &amp; Dialog Trigger (Hover or Focus with Tab)
                  </p>
                  <div className="flex flex-wrap gap-3 items-center">
                    <Tooltip content="Web Speech API is an optional progressive enhancement that may depend on browser/vendor services.">
                      <Button variant="outline" size="sm" rightIcon={<HelpCircle className="w-3.5 h-3.5 text-slate-400" />}>
                        Speech STT Policy
                      </Button>
                    </Tooltip>

                    <Tooltip content="Future Milestone 5+ specification: geometric angle estimate only. Not currently active and never measures psychological confidence.">
                      <Button variant="outline" size="sm" rightIcon={<Sparkles className="w-3.5 h-3.5 text-brand-400" />}>
                        Head Pose Spec (Planned)
                      </Button>
                    </Tooltip>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setIsModalOpen(true)}
                      leftIcon={<Sliders className="w-3.5 h-3.5" />}
                    >
                      Test Modal Primitive
                    </Button>
                  </div>
                </div>

                {/* Loading & Skeletons */}
                <div>
                  <p className="text-xs text-slate-400 mb-2 font-medium">Loading Skeletons &amp; Spinners</p>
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
        </Accordion>
      </section>

      {/* Modal Dialog Primitive Verification */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Design System Dialog Primitive"
        description="Verified with focus trap, escape key dismissal, focus restoration, and backdrop blur."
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
            This modal verifies the shared dialog primitive used across hardware pre-flight workflows and session conclusion confirmations.
          </p>
          <div className="p-3 bg-canvas/80 border border-white/[0.08] rounded-lg text-slate-400">
            <p className="font-semibold text-slate-200 mb-1">Accessibility Highlights:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Traps keyboard focus inside the dialog while open.</li>
              <li>Dismisses upon pressing the <kbd className="px-1 py-0.5 bg-slate-800 rounded text-slate-200">Escape</kbd> key.</li>
              <li>Restores focus to the triggering button upon dismissal.</li>
              <li>Locks background body scrolling to prevent scroll jumping.</li>
            </ul>
          </div>
        </div>
      </Modal>
    </div>
  );
}
