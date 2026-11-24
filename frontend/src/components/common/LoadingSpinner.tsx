import React from 'react';
import { Loader2 } from 'lucide-react';

export interface LoadingSpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export function LoadingSpinner({
  size = 'md',
  label = 'Loading...',
  className = '',
  ...props
}: LoadingSpinnerProps) {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center justify-center gap-2 text-brand-400 ${className}`}
      {...props}
    >
      <Loader2 className={`${sizes[size]} animate-spin text-current`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'rectangular' | 'circular';
}

export function Skeleton({
  variant = 'rectangular',
  className = '',
  ...props
}: SkeletonProps) {
  const variants = {
    text: 'h-4 w-full rounded',
    rectangular: 'rounded-lg',
    circular: 'rounded-full',
  };

  return (
    <div
      className={`animate-pulse bg-slate-800/70 ${variants[variant]} ${className}`}
      aria-hidden="true"
      {...props}
    />
  );
}
