import { useState, useEffect, useRef, useCallback } from 'react';

export interface UseStudioTimerOptions {
  initialSeconds?: number;
  countDown?: boolean;
  onTimeEnd?: () => void;
}

export function useStudioTimer({
  initialSeconds = 0,
  countDown = false,
  onTimeEnd,
}: UseStudioTimerOptions = {}) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const intervalRef = useRef<number | null>(null);
  const onTimeEndRef = useRef(onTimeEnd);
  onTimeEndRef.current = onTimeEnd;

  // Monotonic high-resolution clock tracking (immune to system clock shifts and NTP jumps)
  const accumulatedMsRef = useRef<number>(0);
  const segmentStartRef = useRef<number | null>(null);

  const getNow = () =>
    typeof performance !== 'undefined' ? performance.now() : Date.now();

  const clearTimer = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    clearTimer();
    accumulatedMsRef.current = 0;
    segmentStartRef.current = getNow();
    setIsRunning(true);
    setIsPaused(false);
  }, [clearTimer]);

  const pause = useCallback(() => {
    clearTimer();
    if (segmentStartRef.current !== null) {
      accumulatedMsRef.current += Math.max(0, getNow() - segmentStartRef.current);
      segmentStartRef.current = null;
    }
    setIsPaused(true);
  }, [clearTimer]);

  const resume = useCallback(() => {
    if (isRunning && isPaused) {
      segmentStartRef.current = getNow();
      setIsPaused(false);
    }
  }, [isRunning, isPaused]);

  const reset = useCallback(
    (newSeconds?: number) => {
      clearTimer();
      accumulatedMsRef.current = 0;
      segmentStartRef.current = null;
      setSeconds(newSeconds ?? initialSeconds);
      setIsRunning(false);
      setIsPaused(false);
    },
    [clearTimer, initialSeconds]
  );

  const stop = useCallback(() => {
    clearTimer();
    accumulatedMsRef.current = 0;
    segmentStartRef.current = null;
    setIsRunning(false);
    setIsPaused(false);
  }, [clearTimer]);

  useEffect(() => {
    if (isRunning && !isPaused) {
      if (segmentStartRef.current === null) {
        segmentStartRef.current = getNow();
      }

      const tick = () => {
        const currentSegment =
          segmentStartRef.current !== null
            ? Math.max(0, getNow() - segmentStartRef.current)
            : 0;
        const totalElapsedSecs = Math.floor(
          (accumulatedMsRef.current + currentSegment) / 1000
        );

        if (countDown) {
          const remaining = Math.max(0, initialSeconds - totalElapsedSecs);
          if (remaining <= 0) {
            clearTimer();
            setSeconds(0);
            setIsRunning(false);
            onTimeEndRef.current?.();
            return;
          }
          // Avoid redundant state updates when integer second has not changed
          setSeconds((prev) => (prev !== remaining ? remaining : prev));
        } else {
          const nextSecs = initialSeconds + totalElapsedSecs;
          // Avoid redundant state updates when integer second has not changed
          setSeconds((prev) => (prev !== nextSecs ? nextSecs : prev));
        }
      };

      tick();
      // Tick every 250ms for low-latency second transitions without excessive rerenders
      intervalRef.current = window.setInterval(tick, 250);
    }

    return () => {
      clearTimer();
    };
  }, [isRunning, isPaused, countDown, initialSeconds, clearTimer]);

  // Formatted mm:ss string
  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(Math.abs(totalSecs) / 60);
    const secs = Math.floor(Math.abs(totalSecs) % 60);
    const sign = totalSecs < 0 ? '-' : '';
    return `${sign}${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return {
    seconds,
    formattedTime: formatTime(seconds),
    isRunning,
    isPaused,
    start,
    pause,
    resume,
    reset,
    stop,
    formatTime,
  };
}
