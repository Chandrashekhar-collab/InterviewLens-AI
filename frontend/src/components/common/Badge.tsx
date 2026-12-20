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
      'bg-surface-subtle text-ink border border-line',
    neutral:
      'bg-surface-subtle text-ink-secondary border border-line',
    success:
      'bg-accent-tint text-accent-dark border border-accent-border',
    warning:
      'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]',
    error:
      'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]',
    info:
      'bg-surface-subtle text-ink border border-line-strong',
  };

  const dotColors = {
    default: 'bg-ink',
    neutral: 'bg-ink-secondary',
    success: 'bg-accent',
    warning: 'bg-[#D97706]',
    error: 'bg-[#DC2626]',
    info: 'bg-ink',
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
