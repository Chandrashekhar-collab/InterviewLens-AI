export type HardwarePermissionStatus =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported'
  | 'unknown';

export type HardwareDeviceStatus =
  | 'idle'
  | 'checking'
  | 'active'
  | 'denied'
  | 'unavailable'
  | 'error';

export interface HardwareDeviceOption {
  deviceId: string;
  label: string;
  groupId?: string;
}

export interface HardwareError {
  name: string;
  code: string;
  message: string;
  recoveryAction: string;
}

export interface DiagnosticCheckItem {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'success' | 'warning' | 'error';
  message?: string;
}

export type OverallReadiness = 'not_started' | 'in_progress' | 'partial' | 'ready' | 'blocked';
