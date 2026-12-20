import React, { useId, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User, UserPlus } from 'lucide-react';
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
import type { FastAPIValidationErrorItem, UserProfileResponse } from '../types/api';
import { resolveSafeRedirectTarget } from './LoginPage';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RegisterFieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

function mapValidationItemsToFields(details: unknown): RegisterFieldErrors {
  if (!Array.isArray(details)) return {};
  const mapped: RegisterFieldErrors = {};

  for (const item of details as FastAPIValidationErrorItem[]) {
    if (!item || !Array.isArray(item.loc) || typeof item.msg !== 'string') continue;
    const fieldName = item.loc[item.loc.length - 1];
    if (fieldName === 'full_name' && !mapped.fullName) mapped.fullName = item.msg;
    if (fieldName === 'email' && !mapped.email) mapped.email = item.msg;
    if (fieldName === 'password' && !mapped.password) mapped.password = item.msg;
  }

  return mapped;
}

interface RegisterLocationState {
  from?: unknown;
}

export function RegisterPage() {
  const { status, isAuthenticated, register } = useAuth();
  const location = useLocation();
  const locationState = (location.state as RegisterLocationState | null) ?? null;
  const redirectTarget = resolveSafeRedirectTarget(locationState?.from, location.search);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdUser, setCreatedUser] = useState<UserProfileResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordInputId = useId();
  const passwordErrorId = `${passwordInputId}-error`;
  const confirmPasswordInputId = useId();
  const confirmPasswordErrorId = `${confirmPasswordInputId}-error`;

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
    const errors: RegisterFieldErrors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.fullName = 'Full name must be between 2 and 100 characters.';
    }

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (password.length < 8 || password.length > 128) {
      errors.password = 'Password must be between 8 and 128 characters.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setCreatedUser(null);

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await register(email.trim(), password, fullName.trim());
      setCreatedUser(user);
      setPassword('');
      setConfirmPassword('');
      setFieldErrors({});
    } catch (error) {
      const normalized = toNormalizedApiError(error);
      setSubmitError(normalized.message);
      if (normalized.kind === 'validation_error') {
        const mappedFields = mapValidationItemsToFields(normalized.details);
        if (Object.keys(mappedFields).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...mappedFields }));
        }
      }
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
              <UserPlus className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>New Candidate Registration</span>
            </div>
            <CardTitle className="text-xl text-ink">Create your account</CardTitle>
            <CardDescription>
              Register a candidate profile to sign in with the InterviewLens AI backend.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {createdUser ? (
              <div className="space-y-4">
                <Alert variant="success" title="Registration complete">
                  Account created for <span className="font-semibold text-ink">{createdUser.email}</span>. Sign in with your new credentials to begin.
                </Alert>
                <Link
                  to="/login"
                  state={{ registeredEmail: createdUser.email, registrationSuccess: true, from: redirectTarget }}
                  className="block"
                >
                  <Button variant="primary" size="md" className="w-full">
                    Continue to Sign In
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                {submitError && (
                  <Alert variant="error" title="Registration failed">
                    {submitError}
                  </Alert>
                )}

                <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
                  <Input
                    label="Full name"
                    type="text"
                    name="full_name"
                    autoComplete="name"
                    placeholder="Jordan Doe"
                    minLength={2}
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                      }
                    }}
                    error={fieldErrors.fullName}
                    helperText="2 to 100 characters"
                    leftIcon={<User className="w-4 h-4" />}
                    disabled={isSubmitting}
                    required
                  />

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
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        minLength={8}
                        maxLength={128}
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
                    {fieldErrors.password ? (
                      <p id={passwordErrorId} className="text-xs text-[#B91C1C] mt-1 font-medium" role="alert">
                        {fieldErrors.password}
                      </p>
                    ) : (
                      <p className="text-xs text-ink-secondary mt-1">8 to 128 characters</p>
                    )}
                  </div>

                  <div className="w-full">
                    <label
                      htmlFor={confirmPasswordInputId}
                      className="block text-xs font-medium text-ink mb-1.5"
                    >
                      Confirm password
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
                        id={confirmPasswordInputId}
                        name="confirm_password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (fieldErrors.confirmPassword) {
                            setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                          }
                        }}
                        disabled={isSubmitting}
                        required
                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                        aria-describedby={
                          fieldErrors.confirmPassword ? confirmPasswordErrorId : undefined
                        }
                        className={`w-full rounded-lg bg-canvas border text-ink placeholder-[#9CA3AF] text-sm py-2 pl-9 pr-10 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:bg-surface-subtle disabled:opacity-60 disabled:cursor-not-allowed ${
                          fieldErrors.confirmPassword
                            ? 'border-[#DC2626] focus-visible:ring-[#DC2626]'
                            : 'border-line-strong hover:border-[#9CA3AF] focus:border-ink'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        disabled={isSubmitting}
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        aria-pressed={showConfirmPassword}
                        className="absolute right-2.5 p-1 rounded text-ink-secondary hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <p
                        id={confirmPasswordErrorId}
                        className="text-xs text-[#B91C1C] mt-1 font-medium"
                        role="alert"
                      >
                        {fieldErrors.confirmPassword}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isSubmitting}
                    leftIcon={<UserPlus className="w-4 h-4" />}
                    className="w-full"
                  >
                    {isSubmitting ? 'Creating account...' : 'Create Account'}
                  </Button>
                </form>
              </>
            )}

            <div className="pt-3 border-t border-line text-center text-xs text-ink-secondary">
              Already have an account?{' '}
              <Link
                to="/login"
                state={{ from: redirectTarget }}
                className="text-accent-dark hover:text-accent-darker font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded"
              >
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
