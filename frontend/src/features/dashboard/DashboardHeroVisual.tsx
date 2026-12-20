import { Mic, Timer, ShieldCheck, Scan } from 'lucide-react';

/**
 * Lightweight animated AI Assessment Lens hero visual composition.
 * Uses GPU-composited CSS transforms and SVG rings with zero fake hardware or assessment state.
 */
export function DashboardHeroVisual() {
  return (
    <div
      className="relative rounded-2xl bg-canvas border border-line shadow-card-hover overflow-hidden animate-hero-visual"
      aria-label="InterviewLens AI assessment architecture visual"
    >
      {/* Subtle Light Grid Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid-saas opacity-80"
      />

      {/* Orbital Lens Composition Area */}
      <div className="relative z-10 h-[270px] sm:h-[296px] flex items-center justify-center p-6">
        {/* Outer Counter-Rotating SVG Ring */}
        <svg
          viewBox="0 0 240 240"
          className="absolute w-56 h-56 sm:w-64 sm:h-64 animate-orbit-ccw pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="120"
            cy="120"
            r="108"
            fill="none"
            stroke="rgba(23, 23, 23, 0.08)"
            strokeWidth="1"
            strokeDasharray="6 10"
          />
          <circle
            cx="120"
            cy="12"
            r="3"
            fill="#16A34A"
          />
          <circle
            cx="120"
            cy="228"
            r="2.5"
            fill="#171717"
          />
        </svg>

        {/* Inner Clockwise Precision Arc Ring */}
        <svg
          viewBox="0 0 180 180"
          className="absolute w-40 h-40 sm:w-44 sm:h-44 animate-orbit-cw pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="90"
            cy="90"
            r="76"
            fill="none"
            stroke="rgba(22, 163, 74, 0.24)"
            strokeWidth="1.5"
            strokeDasharray="48 24 14 24"
            strokeLinecap="round"
          />
          <circle
            cx="166"
            cy="90"
            r="3"
            fill="#15803D"
          />
        </svg>

        {/* Central Lens Core */}
        <div className="relative flex flex-col items-center justify-center w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-canvas border border-line-strong shadow-card">
          <div className="w-11 h-11 rounded-xl bg-ink border border-ink flex items-center justify-center text-white shadow-sm">
            <Scan className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-ink">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
            Lens Core
          </span>
        </div>

        {/* Floating Feature Node 1: Speech Input */}
        <div className="absolute top-5 left-4 sm:left-6 animate-float-gentle float-delay-1">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-canvas/95 border border-line shadow-card backdrop-blur-sm">
            <div className="w-6 h-6 rounded-lg bg-surface-subtle border border-line flex items-center justify-center text-ink">
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-[11px] font-semibold text-ink block">Speech Input</span>
              <span className="text-[10px] text-ink-secondary block">Manual + Optional STT</span>
            </div>
          </div>
        </div>

        {/* Floating Feature Node 2: Slide Timing */}
        <div className="absolute top-9 right-4 sm:right-6 animate-float-gentle float-delay-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-canvas/95 border border-line shadow-card backdrop-blur-sm">
            <div className="w-6 h-6 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark">
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-[11px] font-semibold text-ink block">Monotonic Clock</span>
              <span className="text-[10px] text-ink-secondary block">Zero-Drift Pacing</span>
            </div>
          </div>
        </div>

        {/* Floating Feature Node 3: Privacy / Opt-In */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-8 animate-float-gentle float-delay-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-canvas/95 border border-line shadow-card backdrop-blur-sm">
            <div className="w-6 h-6 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-[11px] font-semibold text-ink block">Opt-In Privacy</span>
              <span className="text-[10px] text-ink-secondary block">Zero Media Stored</span>
            </div>
          </div>
        </div>
      </div>

      {/* Honest Architectural Spec Bar */}
      <div className="relative z-10 px-4 py-3 bg-surface-subtle border-t border-line flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
          <span className="text-ink font-medium">Architecture Telemetry</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[10px] text-ink-secondary">
          <span>RMS: Web Audio</span>
          <span className="text-line-strong">•</span>
          <span>Mode: Mock / Live</span>
        </div>
      </div>
    </div>
  );
}
