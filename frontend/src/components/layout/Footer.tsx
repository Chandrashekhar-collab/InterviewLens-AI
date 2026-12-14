import { ShieldCheck, Cpu } from 'lucide-react';

export function Footer() {
  return (
    <footer className="relative z-10 w-full bg-canvas/90 border-t border-white/[0.06] py-6 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-center sm:text-left">
            <span className="font-semibold text-slate-200">InterviewLens AI</span>
            <span className="text-slate-600">•</span>
            <span>Adaptive Interview &amp; Presentation Assessment System</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Local Opt-In Hardware</span>
            </div>
            <span className="hidden sm:inline text-slate-600">•</span>
            <div className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-brand-400" aria-hidden="true" />
              <span>Observable Telemetry Focus</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
