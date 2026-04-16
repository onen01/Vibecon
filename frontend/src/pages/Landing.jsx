import { useState } from 'react';
import { Link } from 'react-router-dom';

const CHIPS = [
  { label: 'JEE 2026', active: true },
  { label: 'NEET', active: false },
  { label: 'UPSC', active: false },
  { label: 'Learn to Code', active: false },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'You take a 15-min diagnostic',
    desc: 'We map exactly which topics you know and which you don\'t.',
  },
  {
    step: '02',
    title: 'We build your personal plan',
    desc: 'Ordered by what matters most for your exam and your specific gaps.',
  },
  {
    step: '03',
    title: 'It adapts every single day',
    desc: 'Got something wrong today? Tomorrow\'s plan changes automatically.',
  },
];

export default function Landing() {
  const [toast, setToast] = useState(false);

  function showToast() {
    if (toast) return;
    setToast(true);
    setTimeout(() => setToast(false), 2800);
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">

      {/* ── NAV ── */}
      <nav className="sticky top-0 z-50 bg-white border-b border-gray-100">
        <div className="max-w-3xl mx-auto px-6 h-14 flex items-center justify-between">
          {/* Logo */}
          <span className="text-base font-sans font-semibold text-gray-900 tracking-tight">
            Adapt<span style={{ color: '#6C63FF' }}>IQ</span>
          </span>

          {/* Log In */}
          <Link
            to="/auth"
            data-testid="nav-login-btn"
            className="text-sm font-sans font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-full px-5 py-2 transition-colors"
          >
            Log in
          </Link>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section className="bg-[#0A0A0F] py-20 px-6">
        <div className="max-w-2xl mx-auto text-center">
          <h1
            className="font-sans font-semibold text-white leading-snug mb-5"
            style={{ fontSize: '26px' }}
            data-testid="hero-tagline"
          >
            The AI that adapts to you.<br />
            Not the other way around.
          </h1>
          <p
            className="font-sans text-gray-400 leading-relaxed mb-8 mx-auto"
            style={{ fontSize: '14px', maxWidth: '380px' }}
          >
            Tell AdaptIQ your goal. It builds your personal learning plan and
            rebuilds it every day based on what you got wrong.
          </p>
          <Link
            to="/auth"
            data-testid="hero-cta-btn"
            className="inline-block font-sans font-medium text-sm text-white rounded-full px-7 py-3 transition-colors"
            style={{ backgroundColor: '#6C63FF' }}
            onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#5A52E0')}
            onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#6C63FF')}
          >
            Get started free
          </Link>
        </div>
      </section>

      {/* ── BUILT FOR ── */}
      <section className="py-12 px-6 border-b border-gray-100">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-sans text-gray-400 uppercase tracking-widest text-center mb-5">
            currently available for
          </p>
          <div className="flex flex-wrap justify-center gap-3" data-testid="chips-row">
            {CHIPS.map(({ label, active }) =>
              active ? (
                <Link
                  key={label}
                  to="/auth"
                  data-testid={`chip-${label.toLowerCase().replace(/\s+/g, '-')}`}
                  className="text-sm font-sans font-medium text-white rounded-full px-5 py-2 transition-colors"
                  style={{ backgroundColor: '#6C63FF' }}
                >
                  {label}
                </Link>
              ) : (
                <button
                  key={label}
                  data-testid={`chip-${label.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={showToast}
                  className="text-sm font-sans font-medium text-gray-400 bg-gray-100 rounded-full px-5 py-2 cursor-pointer hover:bg-gray-200 transition-colors"
                >
                  {label}
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="py-16 px-6 flex-1">
        <div className="max-w-xl mx-auto">
          <p className="text-xs font-sans text-gray-400 uppercase tracking-widest text-center mb-10">
            how it works
          </p>
          <div className="flex flex-col gap-4">
            {HOW_IT_WORKS.map(({ step, title, desc }) => (
              <div
                key={step}
                data-testid={`how-card-${step}`}
                className="bg-white border border-gray-100 rounded-2xl p-6 flex gap-5 items-start"
                style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}
              >
                <span
                  className="text-xs font-sans font-semibold shrink-0 mt-0.5"
                  style={{ color: '#6C63FF' }}
                >
                  {step}
                </span>
                <div>
                  <p className="text-sm font-sans font-semibold text-gray-900 mb-1">
                    {title}
                  </p>
                  <p className="text-sm font-sans text-gray-500 leading-relaxed">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* CTA below cards */}
          <div className="text-center mt-10">
            <Link
              to="/auth"
              data-testid="bottom-cta-btn"
              className="inline-block font-sans font-medium text-sm text-white rounded-full px-7 py-3 transition-colors"
              style={{ backgroundColor: '#6C63FF' }}
              onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#5A52E0')}
              onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#6C63FF')}
            >
              Start your diagnostic
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="py-6 px-6 border-t border-gray-100">
        <p className="text-xs font-sans text-gray-400 text-center">
          AdaptIQ • Built at VibeCon 2026
        </p>
      </footer>

      {/* ── TOAST ── */}
      {toast && (
        <div
          data-testid="coming-soon-toast"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-sm font-sans px-5 py-3 rounded-full shadow-lg z-50"
          style={{ whiteSpace: 'nowrap' }}
        >
          Coming soon. JEE is available now.
        </div>
      )}
    </div>
  );
}
