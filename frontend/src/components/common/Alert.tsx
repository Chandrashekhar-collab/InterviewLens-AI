import React from 'react';
import {
  Info,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  X,
} from 'lucide-react';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  onDismiss?: () => void;
}

export function Alert({
  variant = 'info',
  title,
  children,
  onDismiss,
  className = '',
  ...props
}: AlertProps) {
  const configs = {
    info: {
      container: 'bg-surface-subtle border-line text-ink',
      icon: <Info className="w-4 h-4 text-ink shrink-0" aria-hidden="true" />,
    },
    success: {
      container: 'bg-accent-tint border-accent-border text-accent-darker',
      icon: <CheckCircle2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />,
    },
    warning: {
      container: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
      icon: <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />,
    },
    error: {
      container: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
      icon: <AlertOctagon className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />,
    },
  };

  const { container, icon } = configs[variant];

  return (
    <div
      role="alert"
      className={`rounded-xl border p-3.5 sm:p-4 flex items-start gap-3 text-xs leading-relaxed transition-colors duration-150 animate-fade-in ${container} ${className}`}
      {...props}
    >
      <div className="mt-0.5">{icon}</div>
      <div className="flex-1 min-w-0">
        {title && <h4 className="font-semibold mb-0.5 text-ink">{title}</h4>}
        <div className="text-ink/85">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-ink-secondary hover:text-ink transition-colors p-0.5 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
          aria-label="Dismiss alert"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
