import React, { useId, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  LoadingSpinner,
} from '../components/common';
import { useAuth } from '../context/AuthContext';
import { toNormalizedApiError } from '../services/api';

interface RedirectLocationLike {
  pathname?: string;
  search?: string;
  hash?: string;
}

interface LoginLocationState {
  registeredEmail?: string;
  registrationSuccess?: boolean;
  from?: string | RedirectLocationLike;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeRedirectCandidate(candidate: string): string | null {
  const trimmed = candidate.trim();
  if (!trimmed || !trimmed.startsWith('/')) {
    return null;
  }
  // Reject protocol-relative paths, backslashes, or control characters.
  if (/^\/[/\\]/.test(trimmed) || trimmed.includes('\\') || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }
  try {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'http://localhost';
    const parsed = new URL(trimmed, origin);
    if (parsed.origin !== origin) {
      return null;
    }
    if (parsed.pathname === '/login' || parsed.pathname === '/register') {
      return '/';
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function resolveSafeRedirectTarget(stateFrom: unknown, search: string): string {
  if (typeof stateFrom === 'string') {
    const sanitized = sanitizeRedirectCandidate(stateFrom);
    if (sanitized) return sanitized;
  } else if (stateFrom && typeof stateFrom === 'object') {
    const loc = stateFrom as RedirectLocationLike;
    if (typeof loc.pathname === 'string') {
      const combined = `${loc.pathname}${typeof loc.search === 'string' ? loc.search : ''}${
        typeof loc.hash === 'string' ? loc.hash : ''
      }`;
      const sanitized = sanitizeRedirectCandidate(combined);
      if (sanitized) return sanitized;
    }
  }

  const params = new URLSearchParams(search);
  const queryTarget = params.get('redirect') ?? params.get('next');
  if (queryTarget) {
    const sanitized = sanitizeRedirectCandidate(queryTarget);
    if (sanitized) return sanitized;
  }

  return '/';
}

export function LoginPage() {
  const { status, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LoginLocationState | null) ?? null;
  const redirectTarget = resolveSafeRedirectTarget(state?.from, location.search);

  const [email, setEmail] = useState(state?.registeredEmail ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordInputId = useId();
  const passwordErrorId = `${passwordInputId}-error`;

  if (status === 'loading') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      const normalized = toNormalizedApiError(error);
      setSubmitError(normalized.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-6 sm:py-10 animate-fade-up">
      <div className="w-full max-w-md space-y-5">
        <Card className="border-line shadow-card">
          <CardHeader className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-accent-dark">
              <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Candidate Account Access</span>
            </div>
            <CardTitle className="text-xl text-ink">Sign in to InterviewLens AI</CardTitle>
            <CardDescription>
              Access your authenticated session or continue using local rehearsal studios.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {state?.registrationSuccess && (
              <Alert variant="success" title="Account created">
                Your account has been registered. Sign in with your email and password to start an authenticated session.
              </Alert>
            )}

            {submitError && (
              <Alert variant="error" title="Sign in failed">
                {submitError}
              </Alert>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
              <Input
                label="Email address"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                error={fieldErrors.email}
                leftIcon={<Mail className="w-4 h-4" />}
                disabled={isSubmitting}
                required
              />

              <div className="w-full">
                <label
                  htmlFor={passwordInputId}
                  className="block text-xs font-medium text-ink mb-1.5"
                >
                  Password
                  <span className="text-[#DC2626] ml-1" aria-hidden="true">*</span>
                </label>
                <div className="relative flex items-center">
                  <div
                    className="absolute left-3 text-ink-secondary pointer-events-none flex items-center"
                    aria-hidden="true"
                  >
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id={passwordInputId}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    disabled={isSubmitting}
                    required
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
                    className={`w-full rounded-lg bg-canvas border text-ink placeholder-[#9CA3AF] text-sm py-2 pl-9 pr-10 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:bg-surface-subtle disabled:opacity-60 disabled:cursor-not-allowed ${
                      fieldErrors.password
                        ? 'border-[#DC2626] focus-visible:ring-[#DC2626]'
                        : 'border-line-strong hover:border-[#9CA3AF] focus:border-ink'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={isSubmitting}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 p-1 rounded text-ink-secondary hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id={passwordErrorId} className="text-xs text-[#B91C1C] mt-1 font-medium" role="alert">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSubmitting}
                leftIcon={<LogIn className="w-4 h-4" />}
                className="w-full"
              >
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="pt-3 border-t border-line text-center text-xs text-ink-secondary">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                state={{ from: redirectTarget }}
                className="text-accent-dark hover:text-accent-darker font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded"
              >
                Create an account
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
