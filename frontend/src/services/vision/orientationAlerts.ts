import type { HeadDirectionCategory } from '../../types/headOrientation';

export type HeadTurnAlertDirection = 'left' | 'right';
type HeadAlertZone = 'center' | 'left' | 'right' | 'other';

export const HEAD_ORIENTATION_ALERT_COOLDOWN_MS = 2000;

interface TonePreset {
  frequencyHz: number;
  durationSec: number;
  peakGain: number;
}

const ALERT_TONE_BY_DIRECTION: Record<HeadTurnAlertDirection, TonePreset> = {
  left: { frequencyHz: 540, durationSec: 0.14, peakGain: 0.1 },
  right: { frequencyHz: 640, durationSec: 0.14, peakGain: 0.1 },
};

const VIBRATION_DURATION_MS = 120;

let sharedAudioContext: AudioContext | null = null;
let audioUnlockedByUserGesture = false;

/**
 * Maps existing classified head-orientation categories into left/right/center alert zones
 * without altering MediaPipe detection or threshold calculations.
 */
export function mapHeadDirectionToAlertZone(direction: HeadDirectionCategory): HeadAlertZone {
  if (direction === 'Left' || direction === 'Slight Left') {
    return 'left';
  }
  if (direction === 'Right' || direction === 'Slight Right') {
    return 'right';
  }
  if (direction === 'Facing Camera') {
    return 'center';
  }
  return 'other';
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function hasBrowserUserActivation(): boolean {
  if (audioUnlockedByUserGesture) {
    return true;
  }
  if (typeof navigator === 'undefined') {
    return false;
  }
  const navWithActivation = navigator as Navigator & {
    userActivation?: { hasBeenActive?: boolean; isActive?: boolean };
  };
  return Boolean(
    navWithActivation.userActivation?.isActive ||
      navWithActivation.userActivation?.hasBeenActive,
  );
}

/**
 * Initializes or resumes the shared Web Audio API context synchronously during
 * an explicit user interaction so subsequent head-turn tones satisfy autoplay rules.
 */
export function unlockOrientationAlertAudio(): void {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) {
    return;
  }

  audioUnlockedByUserGesture = true;

  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume().catch(() => {});
    }
  } catch {
    // Gracefully ignore restricted or unavailable Web Audio contexts
  }
}

/**
 * Closes the shared Web Audio API context when head-orientation monitoring stops
 * or unmounts so audio hardware resources are never leaked across sessions.
 */
export function closeOrientationAlertAudio(): void {
  audioUnlockedByUserGesture = false;
  if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
    void sharedAudioContext.close().catch(() => {});
  }
  sharedAudioContext = null;
}

/**
 * Plays a lightweight synthesized Web Audio API tone when audio has already been
 * unlocked by user interaction and the AudioContext is running.
 */
export function playOrientationAlertTone(direction: HeadTurnAlertDirection): boolean {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx || !hasBrowserUserActivation()) {
    return false;
  }

  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx();
    }

    const ctx = sharedAudioContext;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
      return false;
    }
    if (ctx.state !== 'running') {
      return false;
    }

    const preset = ALERT_TONE_BY_DIRECTION[direction];
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(preset.frequencyHz, now);

    // Smooth short attack/release envelope prevents audible speaker clicks
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.exponentialRampToValueAtTime(preset.peakGain, now + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + preset.durationSec);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.onended = () => {
      try {
        oscillator.disconnect();
        gainNode.disconnect();
      } catch {
        // Ignore teardown disconnects
      }
    };

    oscillator.start(now);
    oscillator.stop(now + preset.durationSec + 0.01);
    return true;
  } catch {
    return false;
  }
}

/**
 * Triggers a short haptic pulse when the browser/device supports the Vibration API.
 */
export function triggerOrientationVibration(
  pattern: number | number[] = VIBRATION_DURATION_MS,
): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }

  try {
    return Boolean(navigator.vibrate(pattern));
  } catch {
    return false;
  }
}

export function triggerOrientationAlert(direction: HeadTurnAlertDirection): void {
  playOrientationAlertTone(direction);
  triggerOrientationVibration(VIBRATION_DURATION_MS);
}

export interface HeadOrientationAlertTrackerOptions {
  cooldownMs?: number;
  debounceFrames?: number;
}

/**
 * Stateful edge-triggered alert evaluator:
 * - Requires consecutive frames in the same left/right/center zone (`debounceFrames`).
 * - Triggers once on new LEFT or RIGHT entry, never repeatedly while holding the direction.
 * - Enforces a cooldown (`cooldownMs`) between alerts.
 * - Re-arms only after returning to CENTER (`Facing Camera`) or changing direction/resetting.
 */
export class HeadOrientationAlertTracker {
  private readonly cooldownMs: number;
  private debounceFrames: number;
  private activeAlertSide: HeadTurnAlertDirection | null = null;
  private candidateZone: 'center' | 'left' | 'right' | null = null;
  private candidateFrames = 0;
  private lastAlertAtMs: number | null = null;

  constructor(options: HeadOrientationAlertTrackerOptions = {}) {
    this.cooldownMs = Math.max(0, options.cooldownMs ?? HEAD_ORIENTATION_ALERT_COOLDOWN_MS);
    this.debounceFrames = Math.max(1, Math.trunc(options.debounceFrames ?? 3));
  }

  setDebounceFrames(debounceFrames: number): void {
    this.debounceFrames = Math.max(1, Math.trunc(debounceFrames));
  }

  onTrackingLost(): void {
    // Clear partial transition streaks without losing the active side lock or cooldown
    this.candidateZone = null;
    this.candidateFrames = 0;
  }

  reset(clearCooldown = false): void {
    this.activeAlertSide = null;
    this.candidateZone = null;
    this.candidateFrames = 0;
    if (clearCooldown) {
      this.lastAlertAtMs = null;
    }
  }

  evaluate(direction: HeadDirectionCategory, nowMs: number): HeadTurnAlertDirection | null {
    const zone = mapHeadDirectionToAlertZone(direction);
    if (zone === 'other') {
      this.onTrackingLost();
      return null;
    }

    if (this.candidateZone === zone) {
      this.candidateFrames += 1;
    } else {
      this.candidateZone = zone;
      this.candidateFrames = 1;
    }

    if (this.candidateFrames < this.debounceFrames) {
      return null;
    }

    if (zone === 'center') {
      this.activeAlertSide = null;
      return null;
    }

    // Ignore sustained holds in the same direction
    if (this.activeAlertSide === zone) {
      return null;
    }

    // Record entry into this side even if suppressed by cooldown so holding still never fires late
    this.activeAlertSide = zone;

    if (this.lastAlertAtMs !== null && nowMs - this.lastAlertAtMs < this.cooldownMs) {
      return null;
    }

    this.lastAlertAtMs = nowMs;
    return zone;
  }
}
