import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ApiClientError,
  fetchCurrentUser,
  loginUser,
  logoutUser,
  refreshAuthTokens,
  registerAuthTokenProvider,
  registerUser,
  type AuthTokenProvider,
} from '../services/api';
import type { AuthTokenResponse, UserProfileResponse } from '../types/api';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  user: UserProfileResponse | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<UserProfileResponse>;
  register: (email: string, password: string, fullName: string) => Promise<UserProfileResponse>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<UserProfileResponse | null>;
}

const REFRESH_TOKEN_STORAGE_KEY = 'interviewlens.auth.refresh_token';

interface TrackedRefreshEntry {
  epoch: number;
  refreshToken: string;
  promise: Promise<AuthTokenResponse>;
}

/**
 * Access tokens stay strictly in module memory and are never written to Web Storage.
 * Shared single-flight tracking coordinates mount restoration, HTTP 401 refresh, and
 * logout revocation so single-use rotated refresh tokens are never reused or restored
 * onto a logged-out or superseded session.
 */
let memoryAccessToken: string | null = null;
let inflightSessionRestore: Promise<UserProfileResponse | null> | null = null;
let activeTrackedRefresh: TrackedRefreshEntry | null = null;
let lastRefreshedEpoch: number | null = null;
let sessionEpoch = 0;

function runTrackedRefresh(
  rawRefreshToken: string,
  expectedEpoch: number,
): Promise<AuthTokenResponse> {
  const trimmedToken = rawRefreshToken.trim();
  const storedToken = readStoredRefreshToken();

  if (
    !trimmedToken ||
    sessionEpoch !== expectedEpoch ||
    !storedToken ||
    storedToken !== trimmedToken
  ) {
    return Promise.reject(
      new ApiClientError({
        kind: 'http_error',
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Session has ended. Please sign in again.',
      }),
    );
  }

  if (
    activeTrackedRefresh &&
    activeTrackedRefresh.epoch === expectedEpoch &&
    activeTrackedRefresh.refreshToken === trimmedToken
  ) {
    return activeTrackedRefresh.promise;
  }

  const refreshPromise = refreshAuthTokens({ refresh_token: trimmedToken })
    .then((tokens) => {
      if (sessionEpoch === expectedEpoch) {
        lastRefreshedEpoch = expectedEpoch;
      }
      return tokens;
    })
    .finally(() => {
      if (activeTrackedRefresh === entry) {
        activeTrackedRefresh = null;
      }
    });

  const entry: TrackedRefreshEntry = {
    epoch: expectedEpoch,
    refreshToken: trimmedToken,
    promise: refreshPromise,
  };
  activeTrackedRefresh = entry;
  return refreshPromise;
}

function readStoredRefreshToken(): string | null {
  try {
    const token = window.sessionStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredRefreshToken(token: string): void {
  try {
    window.sessionStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota/privacy restrictions; in-memory access token still functions for this view.
  }
}

function removeStoredRefreshToken(): void {
  try {
    window.sessionStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors during cleanup.
  }
}

function storeSessionTokens(tokens: AuthTokenResponse): void {
  memoryAccessToken = tokens.access_token;
  writeStoredRefreshToken(tokens.refresh_token);
}

function wipeSessionTokens(): void {
  memoryAccessToken = null;
  removeStoredRefreshToken();
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() =>
    readStoredRefreshToken() ? 'loading' : 'unauthenticated',
  );
  const isMountedRef = useRef(true);

  const clearLocalSession = useCallback(() => {
    sessionEpoch += 1;
    lastRefreshedEpoch = null;
    wipeSessionTokens();
    if (isMountedRef.current) {
      setUser(null);
      setStatus('unauthenticated');
    }
  }, []);

  const tokenProvider = useMemo<AuthTokenProvider>(
    () => ({
      getAccessToken: () => memoryAccessToken,
      getRefreshToken: () => readStoredRefreshToken(),
      setTokens: (tokens: AuthTokenResponse) => {
        if (lastRefreshedEpoch !== null && lastRefreshedEpoch === sessionEpoch && readStoredRefreshToken() !== null) {
          storeSessionTokens(tokens);
        }
      },
      clearTokens: () => {
        clearLocalSession();
      },
      refreshTokens: (refreshToken: string) => {
        return runTrackedRefresh(refreshToken, sessionEpoch);
      },
    }),
    [clearLocalSession],
  );

  const refreshSession = useCallback(async (): Promise<UserProfileResponse | null> => {
    if (inflightSessionRestore) {
      const restored = await inflightSessionRestore;
      if (isMountedRef.current) {
        if (restored) {
          setUser(restored);
          setStatus('authenticated');
        } else {
          setUser(null);
          setStatus('unauthenticated');
        }
      }
      return restored;
    }

    const storedRefreshToken = readStoredRefreshToken();
    if (!storedRefreshToken) {
      clearLocalSession();
      return null;
    }

    const epochAtStart = sessionEpoch;
    if (isMountedRef.current) {
      setStatus('loading');
    }

    const restorePromise = (async (): Promise<UserProfileResponse | null> => {
      try {
        const rotatedTokens = await runTrackedRefresh(storedRefreshToken, epochAtStart);

        if (sessionEpoch !== epochAtStart) {
          return null;
        }

        storeSessionTokens(rotatedTokens);
        const profile = await fetchCurrentUser(rotatedTokens.access_token);

        if (sessionEpoch !== epochAtStart) {
          return null;
        }

        return profile;
      } catch {
        if (sessionEpoch === epochAtStart) {
          wipeSessionTokens();
        }
        return null;
      }
    })();

    inflightSessionRestore = restorePromise;
    void restorePromise.finally(() => {
      if (inflightSessionRestore === restorePromise) {
        inflightSessionRestore = null;
      }
    });

    const profile = await restorePromise;

    if (isMountedRef.current && sessionEpoch === epochAtStart) {
      if (profile) {
        setUser(profile);
        setStatus('authenticated');
      } else {
        setUser(null);
        setStatus('unauthenticated');
      }
    }

    return profile;
  }, [clearLocalSession]);

  useEffect(() => {
    isMountedRef.current = true;
    const unregisterProvider = registerAuthTokenProvider(tokenProvider);

    const hasRefreshToken = Boolean(readStoredRefreshToken());
    if (!hasRefreshToken) {
      setUser(null);
      setStatus('unauthenticated');
    } else {
      void refreshSession();
    }

    return () => {
      isMountedRef.current = false;
      unregisterProvider();
    };
  }, [tokenProvider, refreshSession]);

  const login = useCallback(
    async (email: string, password: string): Promise<UserProfileResponse> => {
      sessionEpoch += 1;
      const epochAtLogin = sessionEpoch;

      try {
        const tokens = await loginUser({ email, password });
        if (sessionEpoch !== epochAtLogin) {
          throw new Error('Authentication was superseded by a newer session action.');
        }

        storeSessionTokens(tokens);
        const profile = await fetchCurrentUser(tokens.access_token);

        if (sessionEpoch !== epochAtLogin) {
          throw new Error('Authentication was superseded by a newer session action.');
        }

        if (isMountedRef.current) {
          setUser(profile);
          setStatus('authenticated');
        }
        return profile;
      } catch (error) {
        clearLocalSession();
        throw error;
      }
    },
    [clearLocalSession],
  );

  const register = useCallback(
    async (
      email: string,
      password: string,
      fullName: string,
    ): Promise<UserProfileResponse> => {
      return registerUser({
        email,
        password,
        full_name: fullName,
      });
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    const overlappingRefresh = activeTrackedRefresh;
    const accessToken = memoryAccessToken;
    const refreshToken = readStoredRefreshToken();

    // Immediately invalidate local session state and increment sessionEpoch before async calls.
    clearLocalSession();

    try {
      if (overlappingRefresh) {
        try {
          const rotated = await overlappingRefresh.promise;
          await logoutUser(rotated.access_token, { refresh_token: rotated.refresh_token });
        } catch {
          // Overlapping refresh or revocation failed; nothing left to revoke safely.
        }
        return;
      }

      if (!refreshToken) {
        return;
      }

      if (accessToken) {
        try {
          await logoutUser(accessToken, { refresh_token: refreshToken });
          return;
        } catch (error) {
          const isExpiredAccessToken =
            error instanceof ApiClientError && error.normalized.status === 401;
          if (!isExpiredAccessToken) {
            return;
          }
        }
      }

      // Single-shot rotation when access token is expired or absent; never reuse old refreshToken afterward.
      const rotated = await refreshAuthTokens({ refresh_token: refreshToken });
      await logoutUser(rotated.access_token, { refresh_token: rotated.refresh_token });
    } catch {
      // Local tokens and authentication state remain cleared unconditionally.
    }
  }, [clearLocalSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      login,
      register,
      logout,
      refreshSession,
    }),
    [user, status, login, register, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
