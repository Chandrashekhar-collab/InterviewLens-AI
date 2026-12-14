import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';
import { DiagnosticCheckItem } from '../../types/hardware';

export interface DiagnosticChecklistProps {
  items: DiagnosticCheckItem[];
}

export function DiagnosticChecklist({ items }: DiagnosticChecklistProps) {
  const statusIcons = {
    pending: <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />,
    success: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />,
    warning: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />,
    error: <XCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />,
  };

  const statusStyles = {
    pending: 'border-slate-800 bg-slate-950/40 text-slate-400',
    success: 'border-emerald-800/40 bg-emerald-950/20 text-slate-200',
    warning: 'border-amber-800/40 bg-amber-950/20 text-slate-200',
    error: 'border-rose-800/40 bg-rose-950/20 text-slate-200',
  };

  return (
    <div className="rounded-xl bg-slate-900/95 border border-slate-800 shadow-surface-highlight p-5 space-y-4">
      <div className="pb-3 border-b border-slate-800/60">
        <h3 className="text-sm font-semibold text-slate-100">Hardware Pre-Flight Checklist</h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Step-by-step verification of browser APIs and physical devices
        </p>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className={`p-3 rounded-lg border flex items-start gap-3 transition-all duration-200 ${statusStyles[item.status]}`}
          >
            <div className="mt-0.5">{statusIcons[item.status]}</div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-100">{item.title}</h4>
                <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400">
                  {item.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                {item.description}
              </p>
              {item.message && (
                <p className="text-[11px] mt-1 font-medium text-slate-300 bg-slate-900/60 px-2 py-0.5 rounded border border-slate-800/80 inline-block">
                  {item.message}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
