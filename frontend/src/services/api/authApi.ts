import type {
  AuthTokenResponse,
  LogoutRequest,
  LogoutResponse,
  RefreshTokenRequest,
  UserLoginRequest,
  UserProfileResponse,
  UserRegisterRequest,
} from '../../types/api';
import { ApiClientError, httpClient, type RequestOptions } from './httpClient';

function assertAccessToken(accessToken: string): string {
  const trimmed = accessToken.trim();
  if (!trimmed) {
    throw new ApiClientError({
      kind: 'http_error',
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication required: access token is missing.',
    });
  }
  return trimmed;
}

/**
 * Registers a new candidate account (`POST /api/v1/auth/register`).
 * Returns the created user profile directly without issuing tokens.
 */
export function registerUser(
  payload: UserRegisterRequest,
  options?: RequestOptions,
): Promise<UserProfileResponse> {
  return httpClient.post<UserProfileResponse>('/auth/register', payload, options);
}

/**
 * Authenticates credentials and issues an access/refresh token pair (`POST /api/v1/auth/login`).
 */
export function loginUser(
  payload: UserLoginRequest,
  options?: RequestOptions,
): Promise<AuthTokenResponse> {
  return httpClient.post<AuthTokenResponse>('/auth/login', payload, options);
}

/**
 * Rotates an active refresh token and returns a fresh token pair (`POST /api/v1/auth/refresh`).
 */
export function refreshAuthTokens(
  payload: RefreshTokenRequest,
  options?: RequestOptions,
): Promise<AuthTokenResponse> {
  return httpClient.post<AuthTokenResponse>('/auth/refresh', payload, options);
}

/**
 * Revokes an active refresh token on logout (`POST /api/v1/auth/logout`).
 * Requires both a valid Bearer access token and the refresh token payload.
 */
export async function logoutUser(
  accessToken: string,
  payload: LogoutRequest,
  options?: RequestOptions,
): Promise<LogoutResponse> {
  const validToken = assertAccessToken(accessToken);
  return httpClient.post<LogoutResponse>('/auth/logout', payload, {
    skipAuthRefresh: true,
    ...options,
    accessToken: validToken,
  });
}

/**
 * Fetches the authenticated user's profile (`GET /api/v1/auth/me`).
 */
export async function fetchCurrentUser(
  accessToken: string,
  options?: RequestOptions,
): Promise<UserProfileResponse> {
  const validToken = assertAccessToken(accessToken);
  return httpClient.get<UserProfileResponse>('/auth/me', {
    ...options,
    accessToken: validToken,
  });
}
