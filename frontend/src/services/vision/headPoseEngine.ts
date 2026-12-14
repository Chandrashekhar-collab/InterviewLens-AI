import type { FaceLandmarker, Matrix, NormalizedLandmark } from '@mediapipe/tasks-vision';
import {
  DEFAULT_HEAD_POSE_THRESHOLDS,
  HeadDirectionCategory,
  HeadLandmarkGuidePoints,
  HeadPoseAngles,
  HeadPoseThresholds,
} from '../../types/headOrientation';

const LOCAL_WASM_BASE_PATH = '/mediapipe/wasm';
const LOCAL_FACE_MODEL_PATH = '/mediapipe/models/face_landmarker.task';

/**
 * Subset of canonical MediaPipe Face Mesh indices for minimal non-obstructive facial contour guide.
 */
const FACE_OVAL_INDICES = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];
const EYE_KEYPOINT_INDICES = [33, 133, 362, 263];

/**
 * Dynamically loads @mediapipe/tasks-vision and initializes FaceLandmarker locally.
 * Requests facial transformation matrices while disabling blendshapes to preserve privacy and CPU headroom.
 */
export async function createLocalFaceLandmarker(): Promise<{
  landmarker: FaceLandmarker;
  delegate: 'GPU' | 'CPU';
}> {
  if (typeof window === 'undefined' || typeof WebAssembly === 'undefined') {
    throw new Error('WebAssembly is unavailable in this browser.');
  }

  const visionModule = await import('@mediapipe/tasks-vision');
  const { FilesetResolver, FaceLandmarker: MPFaceLandmarker } = visionModule;

  const vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_BASE_PATH);

  try {
    const landmarker = await MPFaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_FACE_MODEL_PATH,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numFaces: 2,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: true,
    });
    return { landmarker, delegate: 'GPU' };
  } catch {
    const landmarker = await MPFaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_FACE_MODEL_PATH,
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numFaces: 2,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: true,
    });
    return { landmarker, delegate: 'CPU' };
  }
}

function clampDeg(val: number, maxAbs = 75): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(-maxAbs, Math.min(maxAbs, val));
}

/**
 * Decomposes MediaPipe FaceGeometry's 4x4 transformation matrix (column-major, right-handed Y-up, +Z toward camera)
 * into approximate intrinsic Tait-Bryan angles (yaw, pitch, roll) in degrees.
 * Normalizes column vectors to remove uniform face-mesh scale prior to trigonometric extraction.
 */
export function estimateAnglesFromTransformationMatrix(matrix: Matrix): HeadPoseAngles | null {
  if (!matrix || matrix.rows !== 4 || matrix.columns !== 4 || matrix.data.length < 16) {
    return null;
  }

  const d = matrix.data;
  // Verify column-major translation placement (d[14] holds Z translation while bottom row d[3],d[7],d[11] ~ 0)
  const isColumnMajor = Math.abs(d[3]) + Math.abs(d[7]) + Math.abs(d[11]) < 0.01;

  // Read upper-left 3x3 columns [c0, c1, c2]
  const c0x = d[0], c0y = isColumnMajor ? d[1] : d[4], c0z = isColumnMajor ? d[2] : d[8];
  const c1x = isColumnMajor ? d[4] : d[1], c1y = d[5], c1z = isColumnMajor ? d[6] : d[9];
  const c2x = isColumnMajor ? d[8] : d[2], c2y = isColumnMajor ? d[9] : d[6], c2z = d[10];

  const len0 = Math.hypot(c0x, c0y, c0z);
  const len1 = Math.hypot(c1x, c1y, c1z);
  const len2 = Math.hypot(c2x, c2y, c2z);
  if (len0 < 1e-5 || len1 < 1e-5 || len2 < 1e-5) {
    return null;
  }

  // Orthonormal rotation matrix columns R = [r_col0 | r_col1 | r_col2]
  const r00 = c0x / len0;
  const r10 = c0y / len0;
  // Forward head vector f = col2, Up vector u = col1
  const r02 = c2x / len2;
  const r12 = c2y / len2;
  const r22 = c2z / len2;

  const radToDeg = 180 / Math.PI;

  // In raw unmirrored camera frame (+X viewer-right, +Y up, +Z toward camera):
  // Subject turning to their own Right points nose toward -X (r02 < 0) -> negate atan2 so +yaw = user Right.
  const yawDeg = clampDeg(-Math.atan2(r02, Math.hypot(r12, r22)) * radToDeg);
  // Subject tilting head Up points nose toward +Y (r12 > 0) -> +pitch = Up.
  const pitchDeg = clampDeg(Math.atan2(r12, Math.hypot(r02, r22)) * radToDeg);
  // Tilting head toward user's Right shoulder lifts viewer-right axis (+Y on col0, r10 > 0) -> +roll = Right tilt.
  const rollDeg = clampDeg(Math.atan2(r10, r00) * radToDeg);

  return {
    yawDeg: Number(yawDeg.toFixed(1)),
    pitchDeg: Number(pitchDeg.toFixed(1)),
    rollDeg: Number(rollDeg.toFixed(1)),
    source: 'transformation_matrix',
  };
}

/**
 * Fallback geometric approximation using canonical 2D/3D face landmarks when the transformation matrix is absent.
 */
export function estimateAnglesFromLandmarks(
  landmarks: NormalizedLandmark[]
): HeadPoseAngles | null {
  if (!landmarks || landmarks.length < 455) return null;

  const nose = landmarks[1];
  const leftCheek = landmarks[234];  // viewer-left (subject's right)
  const rightCheek = landmarks[454]; // viewer-right (subject's left)
  const forehead = landmarks[10];
  const chin = landmarks[152];
  const eyeA = landmarks[33];
  const eyeB = landmarks[263];

  const faceWidth = Math.hypot(rightCheek.x - leftCheek.x, rightCheek.y - leftCheek.y);
  const faceHeight = Math.hypot(chin.x - forehead.x, chin.y - forehead.y);
  if (faceWidth < 0.02 || faceHeight < 0.02) return null;

  // Horizontal asymmetry of nose relative to cheek midpoint (negated so +yaw = subject Right)
  const midX = (leftCheek.x + rightCheek.x) / 2;
  const yawRatio = (midX - nose.x) / (faceWidth * 0.5);
  const yawDeg = clampDeg(yawRatio * 42);

  // Vertical nose position relative to eye-chin baseline (+pitch = Up)
  const midY = (forehead.y + chin.y) / 2;
  const pitchRatio = (midY - nose.y) / (faceHeight * 0.5);
  const pitchDeg = clampDeg((pitchRatio - 0.06) * 45);

  // Inter-ocular slope (- = tilted left, + = tilted right)
  const rollRad = Math.atan2(eyeA.y - eyeB.y, eyeB.x - eyeA.x);
  const rollDeg = clampDeg(rollRad * (180 / Math.PI));

  return {
    yawDeg: Number(yawDeg.toFixed(1)),
    pitchDeg: Number(pitchDeg.toFixed(1)),
    rollDeg: Number(rollDeg.toFixed(1)),
    source: 'landmark_geometry',
  };
}

/**
 * Classifies smoothed Euler angles into human-readable head direction categories.
 */
export function classifyHeadDirection(
  angles: HeadPoseAngles | null,
  thresholds: HeadPoseThresholds = DEFAULT_HEAD_POSE_THRESHOLDS
): HeadDirectionCategory {
  if (!angles) return 'Tracking Unavailable';

  const { yawDeg, pitchDeg, rollDeg } = angles;
  const absYaw = Math.abs(yawDeg);
  const absPitch = Math.abs(pitchDeg);
  const absRoll = Math.abs(rollDeg);

  if (
    absYaw <= thresholds.frontalYawMaxDeg &&
    absPitch <= thresholds.frontalPitchMaxDeg &&
    absRoll <= thresholds.frontalRollMaxDeg
  ) {
    return 'Facing Camera';
  }

  // If roll tilt is large and exceeds yaw/pitch excursions, classify as Tilted
  if (absRoll > thresholds.tiltRollDeg && absRoll >= absYaw && absRoll >= absPitch) {
    return 'Tilted';
  }

  // Otherwise classify along the dominant excursion axis (yaw vs pitch)
  const normalizedYaw = absYaw / thresholds.frontalYawMaxDeg;
  const normalizedPitch = absPitch / thresholds.frontalPitchMaxDeg;

  if (normalizedYaw >= normalizedPitch && absYaw > thresholds.frontalYawMaxDeg) {
    if (yawDeg < -thresholds.strongYawDeg) return 'Left';
    if (yawDeg < 0) return 'Slight Left';
    if (yawDeg > thresholds.strongYawDeg) return 'Right';
    return 'Slight Right';
  }

  if (absPitch > thresholds.frontalPitchMaxDeg) {
    if (pitchDeg > thresholds.strongPitchDeg) return 'Up';
    if (pitchDeg > 0) return 'Slight Up';
    if (pitchDeg < -thresholds.strongPitchDeg) return 'Down';
    return 'Slight Down';
  }

  return 'Tilted';
}

export function extractGuidePoints(
  landmarks: NormalizedLandmark[]
): HeadLandmarkGuidePoints | null {
  if (!landmarks || landmarks.length < 455) return null;

  return {
    ovalPoints: FACE_OVAL_INDICES.map((i) => ({ x: landmarks[i].x, y: landmarks[i].y })),
    eyePoints: EYE_KEYPOINT_INDICES.map((i) => ({ x: landmarks[i].x, y: landmarks[i].y })),
    noseTip: { x: landmarks[1].x, y: landmarks[1].y },
    chinPoint: { x: landmarks[152].x, y: landmarks[152].y },
  };
}
