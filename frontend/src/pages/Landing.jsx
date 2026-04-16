import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Brain, Map, MessageSquare } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';

const HERO_3D = 'https://static.prod-images.emergentagent.com/jobs/1d587f35-dbfc-49ad-8225-b0b513cf7826/images/4efa4736d9b58a133882b4458a2bd752a07aee0829c4237e611d30a281fc11ba.png';
const TEXTURE = 'https://static.prod-images.emergentagent.com/jobs/1d587f35-dbfc-49ad-8225-b0b513cf7826/images/d85f6c74b126a8231cf3e97bac4d95539e7908957e778a68817cbbeb0cc593ba.png';

const CHIPS = [
  { label: 'JEE 2026',      state: 'active'   },
  { label: 'NEET',          state: 'soon'     },
  { label: 'UPSC',          state: 'disabled' },
  { label: 'Learn to Code', state: 'disabled' },
];

const HOW_IT_WORKS = [
  {
    title: 'You take a 15-min diagnostic',
    desc:  'We map exactly which topics you know and which you don\'t.',
  },
  {
    title: 'We build your personal plan',
    desc:  'Ordered by what matters most for your exam and your specific gaps.',
  },
  {
    title: 'It adapts every single day',
    desc:  'Got something wrong today? Tomorrow\'s plan changes automatically.',
  },
];

function handleChipClick(chip) {
  if (chip.state === 'soon' || chip.state === 'disabled') {
    toast('Coming soon. JEE is available now.');
  }
}

export default function Landing() {
  const { session, loading } = useAuth();

  if (!loading && session) return <Navigate to="/today" replace />;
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
              ADAPTIVE LEARNING PLATFORM
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif tracking-tight text-ink leading-tight mb-6">
              Study smarter.<br />Not the same<br />as everyone else.
            </h1>
            <p className="text-base font-sans text-ink-muted leading-relaxed max-w-md mb-8 mx-auto lg:mx-0">
              Every student has different gaps. AdaptIQ diagnoses exactly what you know,
              builds a plan around <em>your</em> weaknesses, and rebuilds it every single day based on how you perform.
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

      {/* ── Built For ── */}
      <section className="bg-white border-b border-stone-150">
        <div className="max-w-5xl mx-auto px-6 py-10 text-center">
          <p className="text-xs font-sans text-ink-muted mb-4 tracking-wide">
            currently available for
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {CHIPS.map(chip => (
              <button
                key={chip.label}
                data-testid={`chip-${chip.label.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => handleChipClick(chip)}
                disabled={chip.state === 'active'}
                className={`px-4 py-2 rounded-full text-sm font-sans font-medium border transition-colors ${
                  chip.state === 'active'
                    ? 'text-white border-brand-400 cursor-default'
                    : chip.state === 'soon'
                    ? 'bg-white border-stone-200 text-ink-muted hover:border-brand-300 hover:text-ink cursor-pointer'
                    : 'bg-stone-50 border-stone-150 text-stone-300 cursor-pointer'
                }`}
                style={chip.state === 'active' ? { backgroundColor: '#C85A32' } : {}}
              >
                {chip.label}
                {chip.state === 'soon' && (
                  <span className="ml-1.5 text-[10px] text-stone-400">soon</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats bar ── */}
      <div className="bg-canvas border-b border-stone-150">
        <div className="max-w-5xl mx-auto px-6 py-6 grid grid-cols-3 divide-x divide-stone-150">
          {[
            { num: '1.5M', label: 'students appear for JEE yearly' },
            { num: '98.9%', label: 'fail with one-size-fits-all prep' },
            { num: '100%', label: 'personalised plan with AdaptIQ' },
          ].map(({ num, label }) => (
            <div key={num} className="px-6 text-center first:pl-0 last:pr-0">
              <p className="text-2xl font-serif text-brand-400 font-medium">{num}</p>
              <p className="text-xs font-sans text-ink-muted mt-1">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── How It Works ── */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <p className="text-xs font-sans uppercase tracking-[0.2em] font-semibold text-brand-500 mb-3">
            HOW IT WORKS
          </p>
          <h2 className="text-3xl sm:text-4xl font-serif text-ink tracking-tight">
            A plan that actually knows you
          </h2>
        </div>

        <div className="space-y-4 max-w-xl mx-auto">
          {HOW_IT_WORKS.map((card, i) => (
            <div
              key={card.title}
              className="bg-white border border-stone-150 rounded-2xl p-6 flex items-start gap-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300"
            >
              <span className="text-2xl font-serif font-medium shrink-0 mt-0.5" style={{ color: '#C85A32' }}>
                {i + 1}
              </span>
              <div>
                <p className="font-sans font-semibold text-ink text-base mb-1">{card.title}</p>
                <p className="text-sm font-sans text-ink-muted leading-relaxed">{card.desc}</p>
              </div>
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
            Take your free diagnostic. Know exactly where you stand in under 15 minutes.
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
