import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import '../styles/auth.css';

function formatAuthError(err) {
  const raw = err?.message || String(err || 'Authentication failed. Please try again.');
  if (/rate limit|too many requests|429|over_email_send_rate_limit/i.test(raw)) {
    return 'Email rate limit reached. Please wait a few minutes and try again—or connect Brevo SMTP in Supabase Auth Settings for 300 emails/day.';
  }
  if (/invalid login credentials/i.test(raw)) {
    return 'Incorrect email or password. Double-check your details or use "Forgot password?".';
  }
  if (/email not confirmed/i.test(raw)) {
    return 'Please confirm your email address before signing in. You can resend the confirmation email below.';
  }
  return raw;
}

export default function AuthScreen({
  isConfigured,
  theme,
  onToggleTheme,
  onSignIn,
  onSignUp,
  onResendConfirmation,
  onResetPassword,
  onSendMagicLink,
  onUpdatePassword,
  isPasswordRecovery = false,
  onExitRecovery,
}) {
  const [mode, setMode] = useState(isPasswordRecovery ? 'recovery' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResendEmail, setShowResendEmail] = useState('');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  useEffect(() => {
    if (isPasswordRecovery) {
      setMode('recovery');
      setError('');
      setInfoMessage('');
      setShowResendEmail('');
      setPassword('');
      setConfirmPassword('');
    }
  }, [isPasswordRecovery]);

  const isDark = theme === 'dark';

  const handleModeChange = (nextMode) => {
    if (submitting || nextMode === mode) return;
    setMode(nextMode);
    setError('');
    setInfoMessage('');
    setShowResendEmail('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleResend = async () => {
    const targetEmail = (showResendEmail || email).trim();
    if (!targetEmail || resending || !onResendConfirmation) return;
    setResending(true);
    setError('');
    try {
      const result = await onResendConfirmation(targetEmail);
      if (result?.error) {
        setError(formatAuthError(result.error));
      } else {
        setInfoMessage(`Confirmation email resent to ${targetEmail}. Check your inbox and spam folder.`);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setError('');
    setInfoMessage('');
    setShowResendEmail('');

    if (mode === 'recovery') {
      if (password.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const result = await onUpdatePassword(password);
        if (result?.error) {
          setError(formatAuthError(result.error));
        } else {
          setInfoMessage('Password updated! Opening your Slate board…');
          onExitRecovery?.();
        }
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        const result = await onResetPassword(trimmedEmail);
        if (result?.error) {
          setError(formatAuthError(result.error));
        } else {
          setInfoMessage(
            'Password reset link sent! Check your email inbox and open the link to choose a new password.',
          );
        }
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'magic') {
      setSubmitting(true);
      try {
        const result = await onSendMagicLink(trimmedEmail);
        if (result?.error) {
          setError(formatAuthError(result.error));
        } else {
          setInfoMessage('Magic sign-in link sent! Check your email inbox to open Slate.');
        }
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);

    try {
      const action = mode === 'signin' ? onSignIn : onSignUp;
      const result = await action(trimmedEmail, password);

      if (result?.error) {
        const formatted = formatAuthError(result.error);
        setError(formatted);
        if (/email not confirmed/i.test(result.error.message || '')) {
          setShowResendEmail(trimmedEmail);
        }
      } else if (mode === 'signup' && result?.alreadyRegistered) {
        setError(
          result.message ||
            'An account with this email already exists. Try signing in, resetting your password, or resending your confirmation email below.',
        );
        setShowResendEmail(trimmedEmail);
        setPassword('');
      } else if (mode === 'signup' && result?.needsEmailConfirmation) {
        setInfoMessage(
          result.message ||
            'Account created! Check your email inbox to confirm your address before signing in.',
        );
        setShowResendEmail(trimmedEmail);
        setPassword('');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const headingByMode = {
    signin: 'Welcome back',
    signup: 'Create your account',
    forgot: 'Reset your password',
    magic: 'Sign in with a magic link',
    recovery: 'Choose a new password',
  };

  const subheadingByMode = {
    signin: 'Sign in to access your synced Slate task board.',
    signup: 'Create an account to sync your tasks across devices.',
    forgot: 'Enter your account email and we will send you a password reset link.',
    magic: 'We will email you a one-click sign-in link—no password needed.',
    recovery: 'Enter a new password for your Slate account.',
  };

  const submitLabelByMode = {
    signin: submitting ? 'Signing in…' : 'Sign In',
    signup: submitting ? 'Creating account…' : 'Create Account',
    forgot: submitting ? 'Sending link…' : 'Send Reset Link',
    magic: submitting ? 'Sending link…' : 'Email Magic Link',
    recovery: submitting ? 'Updating…' : 'Update Password',
  };

  return (
    <main className="auth-page">
      <button
        type="button"
        className="btn btn-icon auth-theme-toggle"
        onClick={onToggleTheme}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
      </button>

      <section className="auth-card" aria-labelledby="auth-card-heading">
        <div className="auth-card-header">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <span className="brand-mark-bar" />
              <span className="brand-mark-bar" />
              <span className="brand-mark-bar" />
            </span>
            <div className="brand-text">
              <span className="brand-title">Slate</span>
              <span className="brand-subtitle">Personal Task Board</span>
            </div>
          </div>

          {!isConfigured ? (
            <>
              <span className="auth-setup-badge">
                <Cloud size={13} aria-hidden="true" />
                Cloud Sync Setup Required
              </span>
              <h1 id="auth-card-heading" className="auth-heading">
                Connect Supabase to Enable Cloud Sync
              </h1>
              <p className="auth-subheading">
                Slate uses Supabase for authentication and private cloud task storage. Complete
                these two steps to get started:
              </p>
            </>
          ) : (
            <>
              <h1 id="auth-card-heading" className="auth-heading">
                {headingByMode[mode]}
              </h1>
              <p className="auth-subheading">{subheadingByMode[mode]}</p>
            </>
          )}
        </div>

        {!isConfigured ? (
          <ol className="auth-setup-steps">
            <li className="auth-setup-step">
              <span className="auth-setup-step-num" aria-hidden="true">
                1
              </span>
              <div>
                <strong>Create the database schema:</strong> Run{' '}
                <code>supabase/schema.sql</code> in your Supabase project&apos;s SQL Editor.
              </div>
            </li>
            <li className="auth-setup-step">
              <span className="auth-setup-step-num" aria-hidden="true">
                2
              </span>
              <div>
                <strong>Add environment variables:</strong> Set{' '}
                <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code>.env.local</code> (or Vercel Environment Variables), then restart or
                redeploy the app.
              </div>
            </li>
          </ol>
        ) : (
          <>
            {(mode === 'signin' || mode === 'signup') && (
              <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  className={`auth-tab${mode === 'signin' ? ' is-active' : ''}`}
                  onClick={() => handleModeChange('signin')}
                  disabled={submitting}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  className={`auth-tab${mode === 'signup' ? ' is-active' : ''}`}
                  onClick={() => handleModeChange('signup')}
                  disabled={submitting}
                >
                  Create Account
                </button>
              </div>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            {infoMessage && (
              <div className="auth-info-banner" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{infoMessage}</span>
              </div>
            )}

            {showResendEmail && onResendConfirmation && (
              <div className="auth-resend-row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm auth-resend-btn"
                  onClick={handleResend}
                  disabled={resending}
                >
                  <RefreshCw
                    size={13}
                    className={resending ? 'auth-spinner' : ''}
                    aria-hidden="true"
                  />
                  <span>
                    {resending ? 'Resending…' : `Resend confirmation email to ${showResendEmail}`}
                  </span>
                </button>
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {mode !== 'recovery' && (
                <div className="field">
                  <label className="field-label" htmlFor="auth-email">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    className="field-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    disabled={submitting}
                  />
                </div>
              )}

              {(mode === 'signin' || mode === 'signup' || mode === 'recovery') && (
                <div className="field">
                  <div className="auth-field-header">
                    <label className="field-label" htmlFor="auth-password">
                      {mode === 'recovery' ? 'New Password' : 'Password'}
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        className="auth-inline-link"
                        onClick={() => handleModeChange('forgot')}
                        disabled={submitting}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="password-input-wrap">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      className="field-input password-field-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signin' ? 'Enter your password' : 'At least 6 characters'
                      }
                      minLength={6}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      required
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      className="password-eye-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      disabled={submitting}
                    >
                      {showPassword ? (
                        <EyeOff size={16} aria-hidden="true" />
                      ) : (
                        <Eye size={16} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {(mode === 'signup' || mode === 'recovery') && (
                    <p className="auth-hint">Must be at least 6 characters.</p>
                  )}
                </div>
              )}

              {mode === 'recovery' && (
                <div className="field">
                  <label className="field-label" htmlFor="auth-confirm-password">
                    Confirm New Password
                  </label>
                  <div className="password-input-wrap">
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="field-input password-field-input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      minLength={6}
                      autoComplete="new-password"
                      required
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      className="password-eye-btn"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      disabled={submitting}
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={16} aria-hidden="true" />
                      ) : (
                        <Eye size={16} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary auth-submit-btn"
                disabled={submitting}
              >
                {submitting && <Loader2 size={16} className="auth-spinner" aria-hidden="true" />}
                <span>{submitLabelByMode[mode]}</span>
              </button>
            </form>

            {mode === 'signin' && onSendMagicLink && (
              <div className="auth-secondary-actions">
                <button
                  type="button"
                  className="auth-inline-link auth-magic-btn"
                  onClick={() => handleModeChange('magic')}
                  disabled={submitting}
                >
                  <Mail size={14} aria-hidden="true" />
                  <span>Or sign in with a 1-click email link</span>
                </button>
              </div>
            )}

            {(mode === 'forgot' || mode === 'magic') && (
              <div className="auth-secondary-actions">
                <button
                  type="button"
                  className="auth-inline-link auth-magic-btn"
                  onClick={() => handleModeChange('signin')}
                  disabled={submitting}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Back to Sign In</span>
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
