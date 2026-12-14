export type GestureLabel =
  | 'None'
  | 'Closed_Fist'
  | 'Open_Palm'
  | 'Pointing_Up'
  | 'Thumb_Down'
  | 'Thumb_Up'
  | 'Victory'
  | 'ILoveYou';

export const GESTURE_DISPLAY_LABELS: Record<GestureLabel, string> = {
  None: 'Uncertain / Neutral Posture',
  Closed_Fist: 'Closed Fist',
  Open_Palm: 'Open Palm',
  Pointing_Up: 'Pointing Up',
  Thumb_Down: 'Thumbs Down',
  Thumb_Up: 'Thumbs Up',
  Victory: 'Victory / Two-Finger',
  ILoveYou: 'Open Three-Finger Sign',
};

export type GestureEngineStatus =
  | 'idle'
  | 'loading_model'
  | 'active'
  | 'error'
  | 'unsupported';

export type GestureMovementLevel =
  | 'not_measured'
  | 'minimal'
  | 'moderate'
  | 'frequent';

export interface NormalizedLandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface DetectedHandState {
  handedness: 'Left' | 'Right' | 'Unknown';
  gesture: GestureLabel;
  confidence: number;
  landmarks: NormalizedLandmarkPoint[];
}

export interface GestureTelemetrySnapshot {
  engineStatus: GestureEngineStatus;
  error: string | null;
  inferenceActive: boolean;
  framesProcessed: number;
  handsDetectedCount: number;
  hands: DetectedHandState[];
  primaryGesture: GestureLabel | null;
  primaryConfidence: number;
  visibilityRatioPercent: number;
  movementLevel: GestureMovementLevel;
  interruptionCount: number;
}

export interface GestureSessionSummary {
  wasActive: boolean;
  framesProcessed: number;
  framesWithHands: number;
  handVisibilityPercent: number;
  peakHandsCount: number;
  gestureCounts: Record<string, number>;
  movementLevel: GestureMovementLevel;
  avgMovementMagnitude: number;
  interruptionCount: number;
  educationalNotes: string[];
}
