import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Loader2, Eye, EyeOff } from 'lucide-react';

const STUDENT_IMAGE = 'https://images.unsplash.com/photo-1763890965393-1cea435581ab?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxODd8MHwxfHNlYXJjaHwyfHxzdHVkZW50JTIwc3R1ZHlpbmclMjB3YXJtJTIwc3VubGlnaHQlMjBkZXNrfGVufDB8fHx8MTc3NjMyNTk1NHww&ixlib=rb-4.1.0&q=85';

export default function Auth() {
  const [tab, setTab] = useState('signup');
  const [toast, setToast] = useState('');
  const navigate = useNavigate();

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  function handleSignUpSuccess(hasSession) {
    showToast('Account created! Please log in.');
    setTab('login');
    // If email confirmation is off, session exists — still ask them to log in explicitly
    if (hasSession) {
      // Could auto-navigate, but per spec we show success and ask to log in
    }
  }

  return (
    <>
    <div className="min-h-screen bg-canvas flex">
      {/* Left panel — decorative (hidden on mobile) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <img
          src={STUDENT_IMAGE}
          alt="Student studying"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent" />
        <div className="absolute bottom-12 left-10 right-10">
          <p className="text-xs font-sans uppercase tracking-[0.2em] font-semibold text-white/70 mb-3">
            ADAPTIQ FOR JEE
          </p>
          <h2 className="text-3xl font-serif text-white leading-snug mb-4">
            "The student who knows their gaps<br />is already ahead of the crowd."
          </h2>
          <p className="text-sm font-sans text-white/60">
            Personalised preparation for 1.5 million JEE aspirants.
          </p>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          {/* Logo / brand */}
          <div className="mb-8 text-center">
            <p className="text-xs font-sans uppercase tracking-[0.2em] font-semibold text-brand-500 mb-2">
              ADAPTIQ
            </p>
            <h1 className="text-3xl font-serif text-ink">
              {tab === 'signup' ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="text-sm font-sans text-ink-muted mt-1">
              {tab === 'signup'
                ? 'Start your personalised JEE journey today.'
                : 'Pick up exactly where you left off.'}
            </p>
          </div>

          {/* Pill tabs */}
          <div
            className="flex bg-surface-secondary rounded-full p-1 mb-8"
            data-testid="auth-tabs"
          >
            <button
              data-testid="tab-signup"
              onClick={() => setTab('signup')}
              className={`flex-1 py-2 text-sm font-sans font-medium rounded-full transition-all duration-200 ${
                tab === 'signup'
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Sign Up
            </button>
            <button
              data-testid="tab-login"
              onClick={() => setTab('login')}
              className={`flex-1 py-2 text-sm font-sans font-medium rounded-full transition-all duration-200 ${
                tab === 'login'
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Log In
            </button>
          </div>

          {/* Form */}
          {tab === 'signup' ? (
            <SignUpForm onSuccess={handleSignUpSuccess} />
          ) : (
            <LoginForm navigate={navigate} />
          )}
        </div>
      </div>
    </div>

    {/* ── Success toast ── */}
    {toast && (
      <div
        data-testid="signup-success-toast"
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-white border border-green-200 text-green-800 text-sm font-sans px-5 py-3 rounded-full shadow-lg"
        style={{ whiteSpace: 'nowrap' }}
      >
        <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
        {toast}
      </div>
    )}
    </>
  );
}

function SignUpForm({ onSuccess }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignUp(e) {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    setError('');

    const { data, error: signUpError } = await supabase.auth.signUp({ email, password });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    // Insert profile row
    if (data?.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        name,
      }, { onConflict: 'id' });
    }

    if (data?.session) {
      onSuccess(true);
    } else {
      onSuccess(false);
    }
  }

  return (
    <form onSubmit={handleSignUp} className="space-y-4" data-testid="signup-form">
      <div>
        <label className="block text-sm font-sans font-medium text-ink mb-1.5">
          Full Name
        </label>
        <input
          data-testid="signup-name"
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Arjun Sharma"
          required
          className="w-full bg-white border border-stone-150 rounded-xl px-4 py-3 font-sans text-sm text-ink placeholder:text-ink-muted/50 focus:ring-2 focus:ring-brand-200 focus:border-brand-400 focus:outline-none transition-all"
        />
      </div>

      <div>
        <label className="block text-sm font-sans font-medium text-ink mb-1.5">
          Email
        </label>
        <input
          data-testid="signup-email"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="arjun@example.com"
          required
          className="w-full bg-white border border-stone-150 rounded-xl px-4 py-3 font-sans text-sm text-ink placeholder:text-ink-muted/50 focus:ring-2 focus:ring-brand-200 focus:border-brand-400 focus:outline-none transition-all"
        />
      </div>

      <div>
        <label className="block text-sm font-sans font-medium text-ink mb-1.5">
          Password
        </label>
        <div className="relative">
          <input
            data-testid="signup-password"
            type={showPass ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Min. 6 characters"
            required
            className="w-full bg-white border border-stone-150 rounded-xl px-4 py-3 pr-11 font-sans text-sm text-ink placeholder:text-ink-muted/50 focus:ring-2 focus:ring-brand-200 focus:border-brand-400 focus:outline-none transition-all"
          />
          <button
            type="button"
            onClick={() => setShowPass(v => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink transition-colors"
            aria-label={showPass ? 'Hide password' : 'Show password'}
          >
            {showPass ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {error && (
        <p data-testid="signup-error" className="text-sm font-sans text-danger bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          {error}
        </p>
      )}

      <button
        data-testid="signup-submit"
        type="submit"
        disabled={loading}
        className="w-full bg-brand-400 text-white rounded-full py-3 font-sans font-medium text-sm hover:bg-brand-500 transition-colors focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Creating account...
          </>
        ) : (
          'Create Account'
        )}
      </button>
    </form>
  );
}

function LoginForm({ navigate }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { data, error: loginError } = await supabase.auth.signInWithPassword({ email, password });

    if (loginError) {
      setError(loginError.message);
      setLoading(false);
      return;
    }

    // Check diagnostic_complete to decide where to send the user
    const { data: profile } = await supabase
      .from('profiles')
      .select('diagnostic_complete')
      .eq('id', data.user.id)
      .single();

    if (profile?.diagnostic_complete) {
      navigate('/today');
    } else {
      navigate('/onboarding/step1');
    }
  }

  return (
    <form onSubmit={handleLogin} className="space-y-4" data-testid="login-form">
      <div>
        <label className="block text-sm font-sans font-medium text-ink mb-1.5">
          Email
        </label>
        <input
          data-testid="login-email"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="arjun@example.com"
          required
          className="w-full bg-white border border-stone-150 rounded-xl px-4 py-3 font-sans text-sm text-ink placeholder:text-ink-muted/50 focus:ring-2 focus:ring-brand-200 focus:border-brand-400 focus:outline-none transition-all"
        />
      </div>

      <div>
        <label className="block text-sm font-sans font-medium text-ink mb-1.5">
          Password
        </label>
        <div className="relative">
          <input
            data-testid="login-password"
            type={showPass ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Your password"
            required
            className="w-full bg-white border border-stone-150 rounded-xl px-4 py-3 pr-11 font-sans text-sm text-ink placeholder:text-ink-muted/50 focus:ring-2 focus:ring-brand-200 focus:border-brand-400 focus:outline-none transition-all"
          />
          <button
            type="button"
            onClick={() => setShowPass(v => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink transition-colors"
            aria-label={showPass ? 'Hide password' : 'Show password'}
          >
            {showPass ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {error && (
        <p data-testid="login-error" className="text-sm font-sans text-danger bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          {error}
        </p>
      )}

      <button
        data-testid="login-submit"
        type="submit"
        disabled={loading}
        className="w-full bg-brand-400 text-white rounded-full py-3 font-sans font-medium text-sm hover:bg-brand-500 transition-colors focus:ring-2 focus:ring-brand-200 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Logging in...
          </>
        ) : (
          'Log In'
        )}
      </button>
    </form>
  );
}
