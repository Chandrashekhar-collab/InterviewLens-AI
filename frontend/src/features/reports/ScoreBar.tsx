import { Badge, type BadgeProps } from '../../components/common';

export function formatScoreOutOf100(
  score: number | null | undefined,
  emptyLabel = 'Not evaluated',
): string {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return emptyLabel;
  }
  return `${score.toFixed(1)} / 100`;
}

export function formatPercentValue(
  value: number | null | undefined,
  emptyLabel = 'Not evaluated',
  decimals = 1,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return emptyLabel;
  }
  return `${value.toFixed(decimals)}%`;
}

export function formatRatioPercent(
  ratio: number | null | undefined,
  emptyLabel = 'Not measured',
): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) {
    return emptyLabel;
  }
  return `${Math.round(ratio * 100)}%`;
}

export function formatDurationSeconds(
  secs: number | null | undefined,
  emptyLabel = 'Not recorded',
): string {
  if (secs === null || secs === undefined || !Number.isFinite(secs)) {
    return emptyLabel;
  }
  const safeSecs = Math.max(0, Math.round(secs));
  const m = Math.floor(safeSecs / 60);
  const s = safeSecs % 60;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

export function formatNumberValue(
  value: number | null | undefined,
  decimals = 1,
  emptyLabel = 'Not measured',
  suffix = '',
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return emptyLabel;
  }
  return `${value.toFixed(decimals)}${suffix}`;
}

export function formatSignedDegree(deg: number | null | undefined): string {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) {
    return 'Not measured';
  }
  const prefix = deg > 0 ? '+' : '';
  return `${prefix}${deg.toFixed(1)}°`;
}

export function formatDateTime(iso: string | null | undefined, emptyLabel = 'Not recorded'): string {
  if (!iso) return emptyLabel;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return emptyLabel;
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function formatStatusLabel(status: string): string {
  switch (status) {
    case 'completed':
      return 'Completed';
    case 'in_progress':
      return 'In Progress';
    case 'abandoned':
      return 'Abandoned';
    case 'draft':
      return 'Draft';
    default:
      return status.replace(/_/g, ' ');
  }
}

export function getStatusBadgeVariant(status: string): BadgeProps['variant'] {
  switch (status) {
    case 'completed':
      return 'success';
    case 'in_progress':
      return 'info';
    case 'abandoned':
      return 'warning';
    case 'draft':
    default:
      return 'neutral';
  }
}

export function formatMissingMetricLabel(metric: string): string {
  switch (metric) {
    case 'speech_analysis':
      return 'Speech Analysis';
    case 'head_orientation':
      return 'Head Orientation';
    case 'gesture_observations':
      return 'Gesture Observations';
    default:
      return metric.replace(/_/g, ' ');
  }
}

export function getScoreToneVariant(score: number | null | undefined): BadgeProps['variant'] {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return 'neutral';
  }
  if (score >= 75) return 'success';
  if (score >= 50) return 'info';
  return 'warning';
}

export interface ScoreBarProps {
  label: string;
  value: number | null | undefined;
  max?: number;
  emptyLabel?: string;
  unit?: string;
  helperText?: string;
  tone?: 'auto' | 'brand' | 'cyan' | 'emerald' | 'violet';
}

export function ScoreBar({
  label,
  value,
  max = 100,
  emptyLabel = 'Not evaluated',
  unit = '%',
  helperText,
  tone = 'auto',
}: ScoreBarProps) {
  const hasValue = value !== null && value !== undefined && Number.isFinite(value);
  const clampedPct = hasValue ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  let fillClass = 'bg-ink';
  if (tone === 'cyan') {
    fillClass = 'bg-ink';
  } else if (tone === 'emerald' || tone === 'violet') {
    fillClass = 'bg-accent';
  } else if (hasValue) {
    if (clampedPct >= 75) fillClass = 'bg-accent';
    else if (clampedPct >= 50) fillClass = 'bg-ink';
    else fillClass = 'bg-[#D97706]';
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-ink font-medium truncate">{label}</span>
        {hasValue ? (
          <span className="font-mono font-semibold text-ink tabular-nums shrink-0">
            {value.toFixed(1)}
            {unit}
          </span>
        ) : (
          <span className="text-[11px] text-ink-secondary italic shrink-0">{emptyLabel}</span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={hasValue ? Number(value.toFixed(1)) : undefined}
        aria-valuetext={hasValue ? `${value.toFixed(1)}${unit}` : emptyLabel}
        className="h-2 w-full rounded-full bg-surface-subtle border border-line overflow-hidden"
      >
        {hasValue && (
          <div
            className={`h-full rounded-full transition-all duration-300 ${fillClass}`}
            style={{ width: `${clampedPct}%` }}
          />
        )}
      </div>
      {helperText && <p className="text-[11px] text-ink-secondary">{helperText}</p>}
    </div>
  );
}

export interface ScoreRingProps {
  label: string;
  value: number | null | undefined;
  emptyLabel?: string;
  size?: number;
}

export function ScoreRing({
  label,
  value,
  emptyLabel = 'Not evaluated',
  size = 84,
}: ScoreRingProps) {
  const hasValue = value !== null && value !== undefined && Number.isFinite(value);
  const clamped = hasValue ? Math.min(100, Math.max(0, value)) : 0;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor = !hasValue
    ? 'stroke-line-strong'
    : clamped >= 75
    ? 'stroke-[#16A34A]'
    : clamped >= 50
    ? 'stroke-[#171717]'
    : 'stroke-[#D97706]';

  return (
    <div className="flex items-center gap-3.5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={hasValue ? `${label}: ${value.toFixed(1)} out of 100` : `${label}: ${emptyLabel}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-line"
          />
          {hasValue && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              className={`${strokeColor} transition-all duration-300`}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-sm font-bold text-ink tabular-nums leading-none">
            {hasValue ? value.toFixed(0) : 'N/A'}
          </span>
          <span className="text-[10px] text-ink-secondary mt-0.5">
            {hasValue ? '/ 100' : 'score'}
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <span className="text-[11px] uppercase tracking-wider text-ink-secondary font-medium block">
          {label}
        </span>
        <span className="text-sm font-semibold text-ink block mt-0.5 tabular-nums">
          {hasValue ? `${value.toFixed(1)} / 100` : emptyLabel}
        </span>
        {!hasValue && (
          <Badge variant="neutral" size="sm" className="mt-1.5">
            No Score Computed
          </Badge>
        )}
      </div>
    </div>
  );
}
