import type { BackendHealthResponse } from '../../types/api';
import { apiConfig, httpClient, type RequestOptions } from './httpClient';

/**
 * Queries the unauthenticated backend health endpoint configured via `VITE_HEALTH_URL`.
 */
export function checkBackendHealth(options?: RequestOptions): Promise<BackendHealthResponse> {
  return httpClient.get<BackendHealthResponse>(apiConfig.healthUrl, options);
}
