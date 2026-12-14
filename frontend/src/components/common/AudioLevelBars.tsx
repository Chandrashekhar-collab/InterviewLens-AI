export interface AudioLevelBarsProps {
  /** Normalized real RMS audio level from 0 to 100 */
  level: number;
  barCount?: number;
  className?: string;
}

/**
 * Pure data-driven acoustic RMS level bar visualizer.
 * Renders strictly based on real audioLevel telemetry with zero synthetic motion.
 */
export function AudioLevelBars({
  level,
  barCount = 14,
  className = '',
}: AudioLevelBarsProps) {
  const clamped = Math.max(0, Math.min(100, level));

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Microphone input volume level"
      className={`flex items-end gap-1 h-7 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800/90 ${className}`}
    >
      {Array.from({ length: barCount }, (_, idx) => {
        const threshold = ((idx + 1) / barCount) * 100;
        const isActive = clamped >= threshold - 4 && clamped > 0;

        let activeColor = 'bg-emerald-400';
        if (threshold > 80) {
          activeColor = 'bg-rose-400';
        } else if (threshold > 55) {
          activeColor = 'bg-amber-400';
        }

        const heightPercent = isActive
          ? Math.min(100, 35 + Math.round((idx / barCount) * 65))
          : 22;

        return (
          <div
            key={idx}
            className={`flex-1 rounded-sm transition-[height,background-color] duration-75 ${
              isActive ? activeColor : 'bg-slate-800'
            }`}
            style={{ height: `${heightPercent}%` }}
          />
        );
      })}
    </div>
  );
}
