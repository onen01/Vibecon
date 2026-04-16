import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Brain, Map, MessageSquare } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const HERO_3D = 'https://static.prod-images.emergentagent.com/jobs/1d587f35-dbfc-49ad-8225-b0b513cf7826/images/4efa4736d9b58a133882b4458a2bd752a07aee0829c4237e611d30a281fc11ba.png';
const TEXTURE = 'https://static.prod-images.emergentagent.com/jobs/1d587f35-dbfc-49ad-8225-b0b513cf7826/images/d85f6c74b126a8231cf3e97bac4d95539e7908957e778a68817cbbeb0cc593ba.png';

const FEATURES = [
  {
    icon: Brain,
    title: 'Knows Your Gaps',
    desc: 'A 20-question diagnostic maps every weak chapter before you study a single page.',
  },
  {
    icon: Map,
    title: 'Rebuilds Every Day',
    desc: "Wrong answer last night? Tomorrow's plan changes tonight. No two days are the same.",
  },
  {
    icon: MessageSquare,
    title: 'AI Study Chat',
    desc: 'Tell your AI coach "I need 2 days off" — your full roadmap adjusts instantly.',
  },
];

export default function Landing() {
  const { session, loading } = useAuth();

  // Redirect logged-in users straight to the app
  if (!loading && session) return <Navigate to="/today" replace />;

  // While resolving session, show nothing (avoids flash of login buttons)
  if (loading) return null;

  return (
    <div className="min-h-screen bg-canvas">

      {/* ── Navbar ── */}
      <nav className="sticky top-0 z-50 bg-canvas/90 backdrop-blur-xl border-b border-stone-150">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <span className="text-sm font-sans font-semibold text-ink tracking-wide">
            Adapt<span className="text-brand-400">IQ</span>
          </span>
          <div className="flex items-center gap-3">
            <Link
              to="/auth"
              data-testid="nav-login-btn"
              className="text-sm font-sans font-medium text-ink-muted hover:text-ink transition-colors px-3 py-1.5"
            >
              Log In
            </Link>
            <Link
              to="/auth"
              data-testid="nav-signup-btn"
              className="bg-brand-400 text-white rounded-full px-5 py-2 text-sm font-sans font-medium hover:bg-brand-500 transition-colors"
            >
              Sign Up Free
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section
        className="relative overflow-hidden"
        style={{ backgroundImage: `url(${TEXTURE})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
      >
        <div className="absolute inset-0 bg-canvas/80" />
        <div className="relative max-w-5xl mx-auto px-6 pt-20 pb-24 flex flex-col lg:flex-row items-center gap-12">

          {/* Text */}
          <div className="flex-1 text-center lg:text-left">
            <p className="text-xs font-sans uppercase tracking-[0.2em] font-semibold text-brand-500 mb-5">
              ADAPTIQ FOR JEE
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif tracking-tight text-ink leading-tight mb-6">
              Study smarter.<br />Not the same<br />as everyone else.
            </h1>
            <p className="text-base font-sans text-ink-muted leading-relaxed max-w-md mb-8 mx-auto lg:mx-0">
              98.9% of JEE students fail because every platform gives them the same content.
              AdaptIQ gives you a plan built entirely around <em>your</em> gaps — and rebuilds it every single day.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <Link
                to="/auth"
                data-testid="hero-cta-btn"
                className="inline-flex items-center justify-center gap-2 bg-brand-400 text-white rounded-full px-7 py-3.5 font-sans font-medium text-sm hover:bg-brand-500 transition-colors"
              >
                Start Free Diagnostic
                <ArrowRight size={16} strokeWidth={1.5} />
              </Link>
              <Link
                to="/auth"
                data-testid="hero-login-link"
                className="inline-flex items-center justify-center gap-2 bg-transparent text-ink border border-stone-150 rounded-full px-7 py-3.5 font-sans font-medium text-sm hover:bg-surface-secondary transition-colors"
              >
                Already have an account
              </Link>
            </div>
          </div>

          {/* 3D asset */}
          <div className="flex-shrink-0 w-64 lg:w-80">
            <img
              src={HERO_3D}
              alt="AdaptIQ AI visual"
              className="w-full object-contain drop-shadow-2xl"
            />
          </div>
        </div>
      </section>

      {/* ── Stats bar ── */}
      <div className="bg-white border-y border-stone-150">
        <div className="max-w-5xl mx-auto px-6 py-6 grid grid-cols-3 divide-x divide-stone-150">
          {[
            { num: '1.5M', label: 'students appear for JEE yearly' },
            { num: '98.9%', label: 'fail with generic coaching' },
            { num: '100%', label: 'personalised plan with AdaptIQ' },
          ].map(({ num, label }) => (
            <div key={num} className="px-6 text-center first:pl-0 last:pr-0">
              <p className="text-2xl font-serif text-brand-400 font-medium">{num}</p>
              <p className="text-xs font-sans text-ink-muted mt-1">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Features ── */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <p className="text-xs font-sans uppercase tracking-[0.2em] font-semibold text-brand-500 mb-3">
            HOW IT WORKS
          </p>
          <h2 className="text-3xl sm:text-4xl font-serif text-ink tracking-tight">
            A plan that actually knows you
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="bg-white border border-stone-150 rounded-2xl p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300"
            >
              <div className="w-10 h-10 rounded-xl bg-brand-100 flex items-center justify-center mb-4">
                <Icon size={20} strokeWidth={1.5} className="text-brand-500" />
              </div>
              <h3 className="text-lg font-serif text-ink mb-2">{title}</h3>
              <p className="text-sm font-sans text-ink-muted leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Bottom CTA ── */}
      <section className="bg-brand-100 border-t border-stone-150">
        <div className="max-w-5xl mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl sm:text-4xl font-serif text-ink tracking-tight mb-4">
            Ready to stop studying blind?
          </h2>
          <p className="text-base font-sans text-ink-muted mb-8 max-w-md mx-auto">
            Take your free 20-question diagnostic. Know exactly where you stand in under 15 minutes.
          </p>
          <Link
            to="/auth"
            data-testid="bottom-cta-btn"
            className="inline-flex items-center gap-2 bg-brand-400 text-white rounded-full px-8 py-3.5 font-sans font-medium text-sm hover:bg-brand-500 transition-colors"
          >
            Get Started — It's Free
            <ArrowRight size={16} strokeWidth={1.5} />
          </Link>
        </div>
      </section>

    </div>
  );
}
