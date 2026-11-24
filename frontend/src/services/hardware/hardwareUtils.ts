import { HardwareError, HardwarePermissionStatus } from '../../types/hardware';

/**
 * Checks whether the current browser environment supports the MediaDevices API.
 * Validates window.isSecureContext and navigator.mediaDevices.getUserMedia.
 */
export function checkMediaDevicesSupport(): {
  isSupported: boolean;
  isSecureContext: boolean;
  reason?: string;
} {
  const isSecure = typeof window !== 'undefined' ? window.isSecureContext : false;

  if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
    return {
      isSupported: false,
      isSecureContext: isSecure,
      reason:
        'navigator.mediaDevices is not supported in this browser or is blocked by security policy.',
    };
  }

  if (typeof navigator.mediaDevices.getUserMedia !== 'function') {
    return {
      isSupported: false,
      isSecureContext: isSecure,
      reason:
        'getUserMedia is not available. Ensure the application is served over HTTPS or localhost.',
    };
  }

  return {
    isSupported: true,
    isSecureContext: isSecure,
  };
}

/**
 * Queries the Permissions API for a specific device type where supported.
 * Note: Many browsers (including Firefox) do not support 'camera'/'microphone' in permissions.query.
 * This method safely returns 'unknown' instead of throwing an unhandled exception.
 */
export async function queryPermissionState(
  name: 'camera' | 'microphone'
): Promise<HardwarePermissionStatus> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return 'unknown';
  }

  try {
    // Standard query (Chrome, Edge, Opera)
    // TypeScript lib.dom treats Name as PermissionName
    const status = await navigator.permissions.query({
      name: name as PermissionName,
    });
    return status.state as HardwarePermissionStatus;
  } catch {
    // Firefox and some browser versions throw TypeError on camera/microphone query
    return 'unknown';
  }
}

/**
 * Translates standard browser DOMExceptions into friendly messages and actionable recovery instructions.
 */
export function mapMediaError(err: unknown): HardwareError {
  if (!(err instanceof Error)) {
    return {
      name: 'UnknownError',
      code: 'UNKNOWN_ERROR',
      message: 'An unexpected hardware error occurred while accessing devices.',
      recoveryAction: 'Refresh the browser and ensure your webcam and microphone are connected.',
    };
  }

  switch (err.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return {
        name: err.name,
        code: 'PERMISSION_DENIED',
        message: 'Camera or microphone access was denied by your browser or operating system.',
        recoveryAction:
          'Click the lock/camera icon in your browser address bar to allow permissions, or check Windows Privacy Settings.',
      };

    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        name: err.name,
        code: 'DEVICE_NOT_FOUND',
        message: 'No compatible camera or microphone hardware was detected.',
        recoveryAction:
          'Connect an external USB webcam/microphone or verify built-in devices are enabled in Device Manager.',
      };

    case 'NotReadableError':
    case 'TrackStartError':
      return {
        name: err.name,
        code: 'DEVICE_IN_USE',
        message:
          'The device is already in use by another application (e.g., Zoom, Microsoft Teams, Discord).',
        recoveryAction:
          'Close all other video conferencing apps or browser tabs that may be holding the camera/microphone.',
      };

    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return {
        name: err.name,
        code: 'OVERCONSTRAINED',
        message: 'The requested resolution or framerate is not supported by your camera hardware.',
        recoveryAction:
          'The system will fall back to default standard resolution (640x480).',
      };

    case 'SecurityError':
      return {
        name: err.name,
        code: 'INSECURE_CONTEXT',
        message: 'Media capture is prohibited in an insecure context.',
        recoveryAction: 'Access the application via http://localhost:5173 or an HTTPS origin.',
      };

    case 'AbortError':
      return {
        name: err.name,
        code: 'HARDWARE_ABORTED',
        message: 'Hardware stream acquisition was interrupted.',
        recoveryAction: 'Try activating the device test again.',
      };

    default:
      return {
        name: err.name,
        code: 'GENERIC_MEDIA_ERROR',
        message: err.message || 'Could not initialize media device stream.',
        recoveryAction: 'Check device connection and restart the browser if necessary.',
      };
  }
}

/**
 * Sanitizes hardware device labels. Browsers mask labels before permission is granted.
 */
export function sanitizeDeviceLabel(
  device: MediaDeviceInfo,
  index: number,
  fallbackPrefix: string
): string {
  if (device.label && device.label.trim().length > 0) {
    return device.label;
  }
  return `${fallbackPrefix} ${index + 1} (${device.deviceId ? 'Connected' : 'Permission Required'})`;
}
