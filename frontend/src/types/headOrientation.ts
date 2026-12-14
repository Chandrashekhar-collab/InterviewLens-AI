export type FaceTrackingStatus =
  | 'standby'
  | 'initializing'
  | 'detecting'
  | 'face_detected'
  | 'tracking_lost'
  | 'paused'
  | 'error';

export type HeadDirectionCategory =
  | 'Facing Camera'
  | 'Slight Left'
  | 'Left'
  | 'Slight Right'
  | 'Right'
  | 'Slight Up'
  | 'Up'
  | 'Slight Down'
  | 'Down'
  | 'Tilted'
  | 'Tracking Unavailable';

export type TrackingReliabilityLevel =
  | 'high'
  | 'moderate'
  | 'low'
  | 'insufficient';

export interface HeadPoseThresholds {
  /** Maximum absolute yaw (deg) considered frontal */
  frontalYawMaxDeg: number;
  /** Maximum absolute pitch (deg) considered frontal */
  frontalPitchMaxDeg: number;
  /** Maximum absolute roll (deg) considered upright/frontal */
  frontalRollMaxDeg: number;
  /** Threshold separating Slight Left/Right from Left/Right */
  strongYawDeg: number;
  /** Threshold separating Slight Up/Down from Up/Down */
  strongPitchDeg: number;
  /** Threshold classifying head as Tilted when roll dominates */
  tiltRollDeg: number;
  /** Consecutive missing frames required before flagging tracking loss/interruption */
  interruptionDebounceFrames: number;
  /** Consecutive consistent category frames required to register a sustained change event */
  orientationEventDebounceFrames: number;
  /** Minimum tracked frames required for summary reliability */
  minReliableFrames: number;
}

export const DEFAULT_HEAD_POSE_THRESHOLDS: HeadPoseThresholds = {
  frontalYawMaxDeg: 12,
  frontalPitchMaxDeg: 10,
  frontalRollMaxDeg: 12,
  strongYawDeg: 24,
  strongPitchDeg: 20,
  tiltRollDeg: 15,
  interruptionDebounceFrames: 3,
  orientationEventDebounceFrames: 3,
  minReliableFrames: 10,
};

export interface HeadPoseAngles {
  /** Approximate horizontal rotation in degrees (- = Left, + = Right from user perspective) */
  yawDeg: number;
  /** Approximate vertical rotation in degrees (- = Down, + = Up) */
  pitchDeg: number;
  /** Approximate lateral tilt in degrees (- = Left tilt, + = Right tilt) */
  rollDeg: number;
  /** Estimation source */
  source: 'transformation_matrix' | 'landmark_geometry';
}

export interface HeadLandmarkGuidePoints {
  /** Subset of normalized [0..1] landmarks for minimal facial contour & feature overlay */
  ovalPoints: { x: number; y: number }[];
  eyePoints: { x: number; y: number }[];
  noseTip: { x: number; y: number } | null;
  chinPoint: { x: number; y: number } | null;
}

export interface HeadOrientationTelemetry {
  trackingStatus: FaceTrackingStatus;
  error: string | null;
  isPaused: boolean;
  multipleFacesDetected: boolean;
  faceCount: number;
  direction: HeadDirectionCategory;
  angles: HeadPoseAngles | null;
  framesProcessed: number;
  framesWithFace: number;
  trackingCoveragePercent: number;
  frontalDurationSeconds: number;
  nonFrontalDurationSeconds: number;
  interruptionCount: number;
  orientationChangeEvents: number;
  reliability: TrackingReliabilityLevel;
  guidePoints: HeadLandmarkGuidePoints | null;
}

export interface HeadOrientationSessionSummary {
  wasEnabled: boolean;
  sufficientData: boolean;
  framesProcessed: number;
  framesWithFace: number;
  trackingCoveragePercent: number;
  trackedDurationSeconds: number;
  frontalDurationSeconds: number;
  nonFrontalDurationSeconds: number;
  frontalPercentage: number;
  avgYawDeg: number | null;
  avgPitchDeg: number | null;
  avgRollDeg: number | null;
  sustainedOrientationChanges: number;
  trackingInterruptions: number;
  reliability: TrackingReliabilityLevel;
  observations: string[];
}
