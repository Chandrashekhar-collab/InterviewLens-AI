import type {
  AppExceptionResponse,
  AuthTokenResponse,
  FastAPIErrorResponse,
  FastAPIValidationErrorItem,
  NormalizedApiError,
} from '../../types/api';

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api/v1';
const DEFAULT_HEALTH_URL = 'http://127.0.0.1:8000/health';
const DEFAULT_TIMEOUT_MS = 10000;

export interface ApiRuntimeConfig {
  apiBaseUrl: string;
  healthUrl: string;
  useMock: boolean;
}

function normalizeBaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  const base = trimmed && trimmed.length > 0 ? trimmed : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

function resolveHealthUrl(rawHealthUrl: string | undefined, apiBaseUrl: string): string {
  const trimmed = rawHealthUrl?.trim();
  if (trimmed && trimmed.length > 0) {
    return trimmed.replace(/\/+$/, '');
  }
  try {
    return `${new URL(apiBaseUrl).origin}/health`;
  } catch {
    return DEFAULT_HEALTH_URL;
  }
}

const resolvedApiBaseUrl = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const apiConfig: ApiRuntimeConfig = {
  apiBaseUrl: resolvedApiBaseUrl,
  healthUrl: resolveHealthUrl(import.meta.env.VITE_HEALTH_URL, resolvedApiBaseUrl),
  useMock: import.meta.env.VITE_USE_MOCK !== 'false',
};

export class ApiClientError extends Error {
  public readonly normalized: NormalizedApiError;

  constructor(normalized: NormalizedApiError) {
    super(normalized.message);
    this.name = 'ApiClientError';
    this.normalized = normalized;
  }
}

export interface RequestOptions {
  headers?: Record<string, string>;
  accessToken?: string;
  skipAuth?: boolean;
  skipAuthRefresh?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface AuthTokenProvider {
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  setTokens: (tokens: AuthTokenResponse) => void;
  clearTokens: () => void;
  refreshTokens: (refreshToken: string) => Promise<AuthTokenResponse>;
}

let activeTokenProvider: AuthTokenProvider | null = null;
let inflightRefreshPromise: Promise<AuthTokenResponse> | null = null;
let inflightRefreshProvider: AuthTokenProvider | null = null;

/**
 * Registers the active token provider (typically managed by AuthContext).
 * Returns a cleanup callback that clears registration only if still active.
 */
export function registerAuthTokenProvider(provider: AuthTokenProvider | null): () => void {
  activeTokenProvider = provider;
  if (inflightRefreshProvider !== provider) {
    inflightRefreshPromise = null;
    inflightRefreshProvider = null;
  }

  return () => {
    if (activeTokenProvider === provider) {
      activeTokenProvider = null;
      if (inflightRefreshProvider === provider) {
        inflightRefreshPromise = null;
        inflightRefreshProvider = null;
      }
    }
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAppExceptionResponse(payload: unknown): payload is AppExceptionResponse {
  if (!isRecord(payload)) return false;
  if (payload.success !== false || !isRecord(payload.error)) return false;
  return (
    typeof payload.error.code === 'string' &&
    typeof payload.error.message === 'string'
  );
}

function isValidationItem(item: unknown): item is FastAPIValidationErrorItem {
  if (!isRecord(item)) return false;
  return Array.isArray(item.loc) && typeof item.msg === 'string' && typeof item.type === 'string';
}

function isFastAPIErrorResponse(payload: unknown): payload is FastAPIErrorResponse {
  if (!isRecord(payload)) return false;
  if (typeof payload.detail === 'string') return true;
  return Array.isArray(payload.detail);
}

function formatValidationDetails(items: FastAPIValidationErrorItem[]): string {
  const messages = items.map((item) => {
    const path = item.loc.filter((part) => part !== 'body').join('.');
    return path ? `${path}: ${item.msg}` : item.msg;
  });
  return messages.join('; ');
}

function normalizeHttpError(status: number, statusText: string, payload: unknown): NormalizedApiError {
  if (isAppExceptionResponse(payload)) {
    return {
      kind: 'app_exception',
      status,
      code: payload.error.code,
      message: payload.error.message,
      details: payload.error.details,
    };
  }

  if (isFastAPIErrorResponse(payload)) {
    if (Array.isArray(payload.detail)) {
      const validItems = payload.detail.filter(isValidationItem);
      const summary =
        validItems.length > 0
          ? formatValidationDetails(validItems)
          : `Request validation failed (HTTP ${status}).`;
      return {
        kind: 'validation_error',
        status,
        code: 'VALIDATION_ERROR',
        message: summary,
        details: payload.detail,
      };
    }

    return {
      kind: 'http_error',
      status,
      code: `HTTP_${status}`,
      message: payload.detail,
      details: payload,
    };
  }

  if (typeof payload === 'string' && payload.trim().length > 0) {
    return {
      kind: 'http_error',
      status,
      code: `HTTP_${status}`,
      message: payload.trim(),
    };
  }

  return {
    kind: 'http_error',
    status,
    code: `HTTP_${status}`,
    message: statusText
      ? `Request failed with HTTP ${status} (${statusText}).`
      : `Request failed with HTTP ${status}.`,
  };
}

const EXCLUDED_AUTH_SUBPATHS = new Set([
  '/health',
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
]);

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${apiConfig.apiBaseUrl}${normalizedPath}`;
}

function getNormalizedPathname(rawUrl: string): string {
  try {
    return new URL(rawUrl, window.location.origin).pathname.replace(/\/+$/, '') || '/';
  } catch {
    return rawUrl.split('?')[0].replace(/\/+$/, '') || '/';
  }
}

function isExcludedEndpoint(resolvedUrl: string, options: RequestOptions): boolean {
  if (options.skipAuth) {
    return true;
  }

  const normalizedUrl = resolvedUrl.split('?')[0].replace(/\/+$/, '');
  if (normalizedUrl === apiConfig.healthUrl) {
    return true;
  }

  const pathname = getNormalizedPathname(resolvedUrl);
  if (EXCLUDED_AUTH_SUBPATHS.has(pathname)) {
    return true;
  }

  const apiBasePathname = getNormalizedPathname(apiConfig.apiBaseUrl);
  if (apiBasePathname !== '/' && pathname.startsWith(`${apiBasePathname}/`)) {
    const apiSubpath = pathname.slice(apiBasePathname.length);
    return EXCLUDED_AUTH_SUBPATHS.has(apiSubpath);
  }

  return false;
}

async function parseResponseBody(response: Response): Promise<{ ok: boolean; payload: unknown; parseError?: string }> {
  if (response.status === 204 || response.status === 205) {
    return { ok: true, payload: null };
  }

  const contentType = response.headers.get('content-type') ?? '';
  const text = await response.text();

  if (!text) {
    return { ok: true, payload: null };
  }

  const expectsJson = contentType.toLowerCase().includes('application/json');
  if (expectsJson || text.trim().startsWith('{') || text.trim().startsWith('[')) {
    try {
      return { ok: true, payload: JSON.parse(text) as unknown };
    } catch {
      return {
        ok: false,
        payload: text,
        parseError: 'Received malformed JSON response from the backend.',
      };
    }
  }

  return { ok: true, payload: text };
}

type HttpMethod = 'GET' | 'POST' | 'DELETE';
type ResponseType = 'json' | 'blob';

async function executeFetch<T>(
  method: HttpMethod,
  resolvedUrl: string,
  excludedEndpoint: boolean,
  body?: unknown,
  options: RequestOptions = {},
  overrideAccessToken?: string,
  responseType: ResponseType = 'json',
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timerId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const headers: Record<string, string> = {
      Accept: responseType === 'blob' ? 'image/*, application/json' : 'application/json',
      ...options.headers,
    };

    const hasExplicitAuthHeader = 'Authorization' in headers || 'authorization' in headers;

    if (!excludedEndpoint && !hasExplicitAuthHeader) {
      const explicitToken = overrideAccessToken?.trim() || options.accessToken?.trim();
      if (explicitToken) {
        headers.Authorization = `Bearer ${explicitToken}`;
      } else {
        const providerToken = activeTokenProvider?.getAccessToken()?.trim();
        if (providerToken) {
          headers.Authorization = `Bearer ${providerToken}`;
        }
      }
    }

    let requestBody: BodyInit | undefined;
    if (body !== undefined) {
      if (isFormData) {
        // Leave Content-Type unset so the browser attaches the multipart boundary automatically.
        requestBody = body;
      } else {
        if (!('Content-Type' in headers)) {
          headers['Content-Type'] = 'application/json';
        }
        requestBody = JSON.stringify(body);
      }
    }

    const response = await fetch(resolvedUrl, {
      method,
      headers,
      body: method === 'GET' || method === 'DELETE' ? undefined : requestBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      const parsedError = await parseResponseBody(response);
      throw new ApiClientError(normalizeHttpError(response.status, response.statusText, parsedError.payload));
    }

    if (responseType === 'blob') {
      return (await response.blob()) as T;
    }

    const parsed = await parseResponseBody(response);

    if (!parsed.ok) {
      throw new ApiClientError({
        kind: 'parse_error',
        status: response.status,
        code: 'INVALID_JSON',
        message: parsed.parseError ?? 'Invalid JSON response from backend.',
        details: parsed.payload,
      });
    }

    return parsed.payload as T;
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }

    if (timedOut) {
      throw new ApiClientError({
        kind: 'timeout_error',
        status: null,
        code: 'REQUEST_TIMEOUT',
        message: `Backend request timed out after ${timeoutMs}ms.`,
      });
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiClientError({
        kind: 'network_error',
        status: null,
        code: 'REQUEST_ABORTED',
        message: 'Backend request was cancelled.',
      });
    }

    throw new ApiClientError({
      kind: 'network_error',
      status: null,
      code: 'NETWORK_ERROR',
      message:
        error instanceof Error && error.message
          ? `Unable to reach backend at ${apiConfig.apiBaseUrl}: ${error.message}`
          : `Unable to reach backend at ${apiConfig.apiBaseUrl}.`,
    });
  } finally {
    window.clearTimeout(timerId);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function performSingleFlightRefresh(
  provider: AuthTokenProvider,
  sentAccessToken: string | null,
): Promise<string> {
  const latestAccessToken = provider.getAccessToken()?.trim() || null;
  if (latestAccessToken && sentAccessToken && latestAccessToken !== sentAccessToken) {
    return latestAccessToken;
  }

  if (inflightRefreshPromise && inflightRefreshProvider === provider) {
    const tokens = await inflightRefreshPromise;
    return tokens.access_token;
  }

  const refreshToken = provider.getRefreshToken()?.trim();
  if (!refreshToken) {
    provider.clearTokens();
    throw new ApiClientError({
      kind: 'http_error',
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Session expired. Please sign in again.',
    });
  }

  inflightRefreshProvider = provider;
  inflightRefreshPromise = (async () => {
    try {
      const tokens = await provider.refreshTokens(refreshToken);
      if (!tokens.access_token?.trim() || !tokens.refresh_token?.trim()) {
        throw new ApiClientError({
          kind: 'parse_error',
          status: null,
          code: 'INVALID_TOKEN_RESPONSE',
          message: 'Refresh response did not contain valid authentication tokens.',
        });
      }
      provider.setTokens(tokens);
      return tokens;
    } catch (refreshError) {
      provider.clearTokens();
      throw refreshError;
    } finally {
      if (inflightRefreshProvider === provider) {
        inflightRefreshPromise = null;
        inflightRefreshProvider = null;
      }
    }
  })();

  const refreshed = await inflightRefreshPromise;
  return refreshed.access_token;
}

async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
  responseType: ResponseType = 'json',
): Promise<T> {
  const resolvedUrl = buildUrl(path);
  const excludedEndpoint = isExcludedEndpoint(resolvedUrl, options);
  const explicitToken = options.accessToken?.trim();
  const sentTokenBeforeAttempt =
    !excludedEndpoint && !options.headers?.Authorization && !options.headers?.authorization
      ? (explicitToken || activeTokenProvider?.getAccessToken()?.trim() || null)
      : null;

  try {
    return await executeFetch<T>(
      method,
      resolvedUrl,
      excludedEndpoint,
      body,
      options,
      undefined,
      responseType,
    );
  } catch (error) {
    const isUnauthorized =
      error instanceof ApiClientError && error.normalized.status === 401;
    const hasCustomAuthHeader = Boolean(
      options.headers?.Authorization || options.headers?.authorization,
    );
    const provider = activeTokenProvider;

    const canAttemptRefresh =
      isUnauthorized &&
      !excludedEndpoint &&
      !options.skipAuthRefresh &&
      !hasCustomAuthHeader &&
      !options.signal?.aborted &&
      provider !== null;

    if (!canAttemptRefresh) {
      throw error;
    }

    const newAccessToken = await performSingleFlightRefresh(provider, sentTokenBeforeAttempt);
    return executeFetch<T>(
      method,
      resolvedUrl,
      excludedEndpoint,
      body,
      options,
      newAccessToken,
      responseType,
    );
  }
}

export const httpClient = {
  get<T>(path: string, options?: RequestOptions): Promise<T> {
    return request<T>('GET', path, undefined, options);
  },
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>('POST', path, body, options);
  },
  delete<T = void>(path: string, options?: RequestOptions): Promise<T> {
    return request<T>('DELETE', path, undefined, options);
  },
  getBlob(path: string, options?: RequestOptions): Promise<Blob> {
    return request<Blob>('GET', path, undefined, options, 'blob');
  },
};

export function toNormalizedApiError(error: unknown): NormalizedApiError {
  if (error instanceof ApiClientError) {
    return error.normalized;
  }
  return {
    kind: 'network_error',
    status: null,
    code: 'UNKNOWN_ERROR',
    message: error instanceof Error ? error.message : 'An unexpected network error occurred.',
  };
}
