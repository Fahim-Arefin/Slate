import { useState } from 'react';
import { CheckCircle2, Cloud, Loader2, Moon, Sun } from 'lucide-react';
import '../styles/auth.css';

export default function AuthScreen({
  isConfigured,
  theme,
  onToggleTheme,
  onSignIn,
  onSignUp,
}) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const isDark = theme === 'dark';

  const handleModeChange = (nextMode) => {
    if (submitting || nextMode === mode) return;
    setMode(nextMode);
    setError('');
    setInfoMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    setInfoMessage('');
    setSubmitting(true);

    try {
      const action = mode === 'signin' ? onSignIn : onSignUp;
      const result = await action(trimmedEmail, password);

      if (result?.error) {
        setError(result.error.message || String(result.error));
      } else if (mode === 'signup' && result?.needsEmailConfirmation) {
        setInfoMessage(
          result.message ||
            'Account created! Check your email inbox to confirm your address before signing in.'
        );
        setPassword('');
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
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
                {mode === 'signin' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="auth-subheading">
                {mode === 'signin'
                  ? 'Sign in to access your synced Slate task board.'
                  : 'Create an account to sync your tasks across devices.'}
              </p>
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

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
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

              <div className="field">
                <label className="field-label" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  className="field-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signin' ? 'Enter your password' : 'At least 6 characters'}
                  minLength={6}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  disabled={submitting}
                />
                {mode === 'signup' && (
                  <p className="auth-hint">Must be at least 6 characters.</p>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-primary auth-submit-btn"
                disabled={submitting}
              >
                {submitting && <Loader2 size={16} className="auth-spinner" aria-hidden="true" />}
                <span>
                  {submitting
                    ? mode === 'signin'
                      ? 'Signing in…'
                      : 'Creating account…'
                    : mode === 'signin'
                      ? 'Sign In'
                      : 'Create Account'}
                </span>
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
