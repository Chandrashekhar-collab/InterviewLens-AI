import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';
import { DiagnosticCheckItem } from '../../types/hardware';

export interface DiagnosticChecklistProps {
  items: DiagnosticCheckItem[];
}

export function DiagnosticChecklist({ items }: DiagnosticChecklistProps) {
  const statusIcons = {
    pending: <Clock className="w-4 h-4 text-ink-secondary shrink-0" aria-hidden="true" />,
    success: <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />,
    warning: <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />,
    error: <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />,
  };

  const statusStyles = {
    pending: 'border-line bg-surface-subtle text-ink',
    success: 'border-accent-border bg-accent-tint text-ink',
    warning: 'border-[#FDE68A] bg-[#FFFBEB] text-ink',
    error: 'border-[#FECACA] bg-[#FEF2F2] text-ink',
  };

  return (
    <div className="rounded-xl bg-canvas border border-line shadow-card p-5 space-y-4">
      <div className="pb-3 border-b border-line">
        <h3 className="text-sm font-semibold text-ink">Hardware Pre-Flight Checklist</h3>
        <p className="text-xs text-ink-secondary mt-0.5">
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
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-ink">{item.title}</h4>
                <span className="text-[10px] uppercase font-mono tracking-wider text-ink-secondary">
                  {item.status}
                </span>
              </div>
              <p className="text-[11px] text-ink-secondary mt-0.5 leading-relaxed">
                {item.description}
              </p>
              {item.message && (
                <p className="text-[11px] mt-1 font-medium text-ink bg-canvas px-2 py-0.5 rounded border border-line inline-block">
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
