import type { GestureRecognizer } from '@mediapipe/tasks-vision';

/**
 * Canonical 21-landmark MediaPipe hand skeleton connection pairs.
 * Kept static so the canvas overlay renders without synchronously bundling the WASM runtime.
 */
export const HAND_LANDMARK_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index finger
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle finger
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring finger
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20], // Pinky & palm base
];

const LOCAL_WASM_BASE_PATH = '/mediapipe/wasm';
const LOCAL_MODEL_ASSET_PATH = '/mediapipe/models/gesture_recognizer.task';

/**
 * Dynamically imports @mediapipe/tasks-vision and initializes a local GestureRecognizer
 * using staged WASM and float16 model assets. Falls back from GPU to CPU delegate when needed.
 */
export async function createLocalGestureRecognizer(): Promise<GestureRecognizer> {
  if (typeof window === 'undefined' || typeof WebAssembly === 'undefined') {
    throw new Error('WebAssembly is not supported in this browser environment.');
  }

  const visionModule = await import('@mediapipe/tasks-vision');
  const { FilesetResolver, GestureRecognizer: MPertGestureRecognizer } = visionModule;

  const vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_BASE_PATH);

  try {
    return await MPertGestureRecognizer.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_MODEL_ASSET_PATH,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  } catch {
    // Fallback to CPU delegate for laptops where WebGL delegate fails to initialize
    return await MPertGestureRecognizer.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: LOCAL_MODEL_ASSET_PATH,
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }
}
