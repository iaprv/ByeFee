import { CheckCircle2 } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { ByeFeeLogo } from '../components/ByeFeeLogo';
import { GlassSegments } from '../components/GlassSegments';
import { useAuth } from '../context/AuthContext';

interface AuthPageProps {
  onNavigate: (path: string) => void;
}

const ALLOWED_RETURN_PREFIXES = [
  '/dashboard',
  '/calendar',
  '/reminders',
  '/profile',
  '/sub/',
  '/subscription/',
  '/guides',
  '/help',
];

function consumeReturnTo(): string {
  try {
    const saved = sessionStorage.getItem('byefee-return-to');
    sessionStorage.removeItem('byefee-return-to');
    if (saved && saved.startsWith('/') && ALLOWED_RETURN_PREFIXES.some((p) => saved === p || saved.startsWith(p))) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return '/dashboard';
}

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try logging in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication yet. Please use Google sign-in or enable Email/Password in Firebase Console.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google sign-in yet. Add this site hostname under Firebase Console → Authentication → Settings → Authorized domains.';
    default:
      return (err as { message?: string })?.message || 'Authentication failed. Please try again.';
  }
}

export function AuthPage({ onNavigate }: AuthPageProps) {
  const {
    user,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resetPassword,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (user) {
    return (
      <section className="max-w-[520px] mx-auto px-6 py-20">
        <div className="liquid-glass-card rounded-[20px] p-8 sm:p-10 text-center">
          <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-white border border-black text-black flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display font-bold text-[28px] tracking-[-0.02em] text-black mb-2">
            You’re signed in
          </h1>
          <p className="text-[15px] text-black mb-7">
            Signed in as <span className="font-medium text-black">{user.email}</span>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="liquid-glass-cta rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/profile')}
              className="liquid-glass-btn-subtle rounded-[14px] px-5 py-3 text-[15px] font-medium text-black cursor-pointer"
            >
              Profile
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleGoogle = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await signInWithGoogle();
      onNavigate(consumeReturnTo());
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await resetPassword(email);
        setInfo('Password reset link sent. Check your inbox.');
      } catch (err) {
        setError(friendlyAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register' && !name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        onNavigate(consumeReturnTo());
      } else {
        await registerWithEmail(name, email, password);
        onNavigate(consumeReturnTo());
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-[500px] mx-auto px-6 py-14 sm:py-20">
      <div className="liquid-glass-card rounded-[20px] p-7 sm:p-9">
        <div className="mb-4">
          <ByeFeeLogo className="h-[22px]" />
        </div>
        <h1 className="font-display font-bold text-[32px] leading-[1.08] tracking-[-0.03em] text-black mb-2">
          {mode === 'login'
            ? 'Welcome back'
            : mode === 'register'
              ? 'Create your account'
              : 'Reset password'}
        </h1>
        <p className="text-[14.5px] text-black mb-6">
          {mode === 'login'
            ? 'Sign in to sync your subscriptions, free trials, and cancel-by reminders across devices.'
            : mode === 'register'
              ? 'Create a free ByeFee account to keep your subscriptions synced privately.'
              : 'Enter your email and we will send you a password reset link.'}
        </p>

        {/* Mode switch */}
        <GlassSegments
          variant="ink"
          fullWidth
          sounds
          ariaLabel="Account access mode"
          items={[
            { key: 'login', label: 'Login' },
            { key: 'register', label: 'Register' },
          ]}
          activeIndex={mode === 'login' ? 0 : mode === 'register' ? 1 : -1}
          onSelect={(_, item) => {
            setMode(item.key as 'login' | 'register');
            setError('');
            setInfo('');
          }}
          className="mb-6"
        />

        {/* Google Sign-In */}
        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="liquid-glass-btn-subtle w-full inline-flex items-center justify-center gap-3 rounded-[14px] px-4 py-3 text-[15px] font-medium text-black cursor-pointer disabled:opacity-50"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="currentColor"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="currentColor"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="currentColor"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.06em] text-black">
          <div className="h-px flex-1 bg-black/20" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-black/20" />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-[13px] font-medium text-black mb-1.5"
              >
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                autoComplete="name"
                className="metallic-input w-full rounded-[12px] px-4 py-2.5 text-[14px]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-[13px] font-medium text-black mb-1.5"
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              autoComplete="email"
              className="metallic-input w-full rounded-[12px] px-4 py-2.5 text-[14px]"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-[13px] font-medium text-black"
                >
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setInfo('');
                    }}
                    className="text-[12px] font-medium text-black underline underline-offset-2 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                className="metallic-input w-full rounded-[12px] px-4 py-2.5 text-[14px]"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-[10px] bg-white border border-black px-3.5 py-2.5 text-[13px] font-medium text-black"
            >
              {error}
            </p>
          )}

          {info && (
            <p
              role="status"
              className="rounded-[10px] bg-white border border-black/40 px-3.5 py-2.5 text-[13px] font-medium text-black"
            >
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="liquid-glass-cta w-full rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Login with Email'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfo('');
              }}
              className="w-full text-center text-[13px] font-medium text-black underline underline-offset-4 cursor-pointer"
            >
              Back to Login
            </button>
          )}
        </form>

        <p className="text-[12px] text-black text-center mt-5">
          By continuing, you agree to our{' '}
          <button
            type="button"
            onClick={() => onNavigate('/terms')}
            className="underline hover:opacity-75 cursor-pointer"
          >
            Terms
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={() => onNavigate('/privacy')}
            className="underline hover:opacity-75 cursor-pointer"
          >
            Privacy Policy
          </button>
          .
        </p>
      </div>
    </section>
  );
}
