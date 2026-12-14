import {
  BarChart3,
  ArrowLeft,
  Clock,
  FileText,
  Activity,
  Compass,
  Video,
  Presentation,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  PageHeader,
  Alert,
  EmptyState,
  Accordion,
} from '../components/common';

export function ReportsPlaceholder() {
  const metricSpecs = [
    {
      id: 'speech-pacing',
      title: 'Speech Pacing (Words Per Minute)',
      status: 'Planned — Milestone 5',
      icon: <Clock className="w-4 h-4 text-brand-400" />,
      description:
        'Calculates average spoken/entered words per minute across question response intervals using observable word counts and monotonic timer deltas.',
      notes: 'Currently available as per-question word count and duration inside immediate post-session summaries.',
    },
    {
      id: 'fluency-balance',
      title: 'Fluency & Pause Distribution',
      status: 'Planned — Milestone 5',
      icon: <Activity className="w-4 h-4 text-violet-400" />,
      description:
        'Compares silent pauses against voiced intervals derived strictly from local RMS energy thresholds when microphone metering is opted in.',
      notes: 'No audio clips are stored; only derived numerical ratios are retained in the planned Milestone 5 schema.',
    },
    {
      id: 'response-completeness',
      title: 'Response Completeness & Coverage',
      status: 'Planned — Milestone 5',
      icon: <FileText className="w-4 h-4 text-emerald-400" />,
      description:
        'Aggregates answered vs skipped prompts and slide outline coverage percentages across multi-session practice histories.',
      notes: 'Per-session completion counts already render immediately upon finishing an Interview or Presentation run.',
    },
    {
      id: 'head-orientation',
      title: 'Geometric Head Orientation Regularity',
      status: 'Future Specification — Not Active',
      icon: <Compass className="w-4 h-4 text-cyan-400" />,
      description:
        'Planned geometric framing stability specification. Evaluates basic center-frame alignment consistency without psychological or biometric claims.',
      notes: 'Not currently computed or persisted. Zero emotion detection, eye tracking, or confidence inference is ever performed.',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader
        title="Assessment Scorecards &amp; Analytics"
        subtitle="Longitudinal Performance Review &amp; Observable Telemetry Specifications"
        badge={
          <Badge variant="neutral" size="sm" hasDot>
            Milestone 5 Target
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

      <Alert variant="info" title="Module Scheduled for Milestone 5 — Zero Fake Results">
        Cross-session historical analytics, persistent scorecard storage, and comparative pacing charts will be implemented in Milestone 5. Immediate volatile summaries are already shown right after finishing an Interview or Presentation session.
      </Alert>

      {/* Honest Empty State for Historical Reports */}
      <section aria-labelledby="reports-empty-heading">
        <h2 id="reports-empty-heading" className="sr-only">
          Historical Assessment Runs
        </h2>
        <EmptyState
          icon={<BarChart3 className="w-6 h-6 text-slate-400" />}
          title="No Persisted Historical Scorecards Yet"
          description="Session data currently remains volatile in memory for zero-storage privacy. Complete a live practice run below to inspect your immediate post-session summary."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link to="/interview">
                <Button variant="primary" size="sm" leftIcon={<Video className="w-3.5 h-3.5" />}>
                  Start Interview Session
                </Button>
              </Link>
              <Link to="/presentation">
                <Button variant="outline" size="sm" leftIcon={<Presentation className="w-3.5 h-3.5 text-violet-400" />}>
                  Start Presentation Rehearsal
                </Button>
              </Link>
            </div>
          }
        />
      </section>

      {/* Observable Metric Specifications */}
      <section aria-labelledby="spec-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/60">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2 id="spec-heading" className="text-sm font-semibold text-slate-200">
              Planned Scorecard Dimensions (Specification Preview)
            </h2>
          </div>
          <Badge variant="neutral" size="sm">
            No Simulated User Scores
          </Badge>
        </div>

        <div className="space-y-3">
          {metricSpecs.map((spec, index) => (
            <div key={spec.id} className={`animate-fade-up stagger-${Math.min(index + 1, 4)}`}>
              <Accordion
                title={spec.title}
                subtitle={spec.description}
                icon={spec.icon}
                badge={
                  <Badge variant="neutral" size="sm">
                    {spec.status}
                  </Badge>
                }
                defaultOpen={index === 0}
              >
                <Card variant="outline" className="bg-slate-950/60 border-slate-800/80">
                  <CardHeader className="py-3 px-4">
                    <CardTitle className="text-xs text-slate-200">Implementation Status &amp; Boundary Note</CardTitle>
                    <CardDescription className="text-[11px]">{spec.notes}</CardDescription>
                  </CardHeader>
                  <CardContent className="py-3 px-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>Data Source: Observable client telemetry only</span>
                    <span className="font-mono text-slate-300">Status: Pending M5 Persistence</span>
                  </CardContent>
                </Card>
              </Accordion>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
