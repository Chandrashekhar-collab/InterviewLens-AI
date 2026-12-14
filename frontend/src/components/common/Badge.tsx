import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'neutral' | 'success' | 'warning' | 'error' | 'info';
  size?: 'sm' | 'md';
  hasDot?: boolean;
}

export function Badge({
  children,
  variant = 'default',
  size = 'md',
  hasDot = false,
  className = '',
  ...props
}: BadgeProps) {
  const baseStyles =
    'inline-flex items-center font-medium rounded-full select-none transition-colors duration-150';

  const variants = {
    default:
      'bg-brand-950/75 text-brand-300 border border-brand-800/60',
    neutral:
      'bg-slate-800/80 text-slate-300 border border-slate-700/60',
    success:
      'bg-emerald-950/75 text-emerald-300 border border-emerald-800/60',
    warning:
      'bg-amber-950/75 text-amber-300 border border-amber-800/60',
    error:
      'bg-rose-950/75 text-rose-300 border border-rose-800/60',
    info:
      'bg-sky-950/75 text-sky-300 border border-sky-800/60',
  };

  const dotColors = {
    default: 'bg-brand-400',
    neutral: 'bg-slate-400',
    success: 'bg-emerald-400',
    warning: 'bg-amber-400',
    error: 'bg-rose-400',
    info: 'bg-sky-400',
  };

  const sizes = {
    sm: 'text-[11px] px-2.5 py-0.5 gap-1.5',
    md: 'text-xs px-2.5 py-1 gap-1.5',
  };

  return (
    <span
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {hasDot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[variant]}`}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
