import { Mic, Timer, ShieldCheck, Scan } from 'lucide-react';

/**
 * Lightweight animated AI Assessment Lens hero visual composition.
 * Uses GPU-composited CSS transforms and SVG rings with zero fake hardware or assessment state.
 */
export function DashboardHeroVisual() {
  return (
    <div
      className="relative rounded-2xl bg-surface-card border border-white/[0.08] shadow-card-lift overflow-hidden animate-hero-visual"
      aria-label="InterviewLens AI assessment architecture visual"
    >
      {/* Subtle Grid & Controlled Radial Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid-saas opacity-75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(99,102,241,0.16),rgba(6,182,212,0.06)_45%,transparent_72%)]"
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
            stroke="rgba(34, 211, 238, 0.16)"
            strokeWidth="1"
            strokeDasharray="6 10"
          />
          <circle
            cx="120"
            cy="12"
            r="3"
            fill="rgba(34, 211, 238, 0.55)"
          />
          <circle
            cx="120"
            cy="228"
            r="2.5"
            fill="rgba(129, 140, 248, 0.5)"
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
            stroke="rgba(129, 140, 248, 0.25)"
            strokeWidth="1.5"
            strokeDasharray="48 24 14 24"
            strokeLinecap="round"
          />
          <circle
            cx="166"
            cy="90"
            r="3"
            fill="rgba(167, 139, 250, 0.7)"
          />
        </svg>

        {/* Central Lens Core */}
        <div className="relative flex flex-col items-center justify-center w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-surface-elevated border border-brand-400/35 shadow-subtle-glow">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-brand-500/25 to-cyan-500/20 border border-white/10 flex items-center justify-center text-brand-300">
            <Scan className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="mt-1.5 text-[10px] font-semibold tracking-wider uppercase text-slate-200">
            Lens Core
          </span>
        </div>

        {/* Orbiting Feature Node 1: Speech Pacing */}
        <div className="absolute top-5 left-4 sm:left-6 animate-float-gentle float-delay-1">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-elevated/95 border border-white/[0.09] shadow-lg backdrop-blur-sm">
            <div className="w-6 h-6 rounded-lg bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300">
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-[11px] font-semibold text-slate-100 block">Speech Input</span>
              <span className="text-[10px] text-slate-400 block">Manual + Optional STT</span>
            </div>
          </div>
        </div>

        {/* Orbiting Feature Node 2: Slide Timing */}
        <div className="absolute top-9 right-4 sm:right-6 animate-float-gentle float-delay-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-elevated/95 border border-white/[0.09] shadow-lg backdrop-blur-sm">
            <div className="w-6 h-6 rounded-lg bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-[11px] font-semibold text-slate-100 block">Monotonic Clock</span>
              <span className="text-[10px] text-slate-400 block">Zero-Drift Pacing</span>
            </div>
          </div>
        </div>

        {/* Orbiting Feature Node 3: Privacy / Opt-In */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-8 animate-float-gentle float-delay-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-elevated/95 border border-white/[0.09] shadow-lg backdrop-blur-sm">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="text-[11px] font-semibold text-slate-100 block">Opt-In Privacy</span>
              <span className="text-[10px] text-slate-400 block">Zero Media Stored</span>
            </div>
          </div>
        </div>
      </div>

      {/* Honest Architectural Spec Bar */}
      <div className="relative z-10 px-4 py-3 bg-canvas/75 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" aria-hidden="true" />
          <span className="text-slate-300 font-medium">Architecture Telemetry</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
          <span>RMS: Web Audio</span>
          <span className="text-slate-600">•</span>
          <span>State: Volatile</span>
        </div>
      </div>
    </div>
  );
}
