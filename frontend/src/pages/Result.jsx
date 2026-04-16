import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const SCORE_LABELS = [
  { max: 1, label: 'Needs more practice' },
  { max: 3, label: 'Good progress!' },
  { max: 4, label: 'Great work!' },
  { max: 5, label: 'Excellent!' },
];

function scoreLabel(score) {
  return SCORE_LABELS.find(s => score <= s.max)?.label || 'Excellent!';
}

function scoreColor(score, total) {
  const pct = total > 0 ? score / total : 0;
  if (pct < 0.4) return '#EF4444';
  if (pct < 0.8) return '#F59E0B';
  return '#22C55E';
}

export default function Result() {
  const { state }  = useLocation();
  const navigate   = useNavigate();
  const {
    score = 0,
    totalQuestions = 5,
    encouragementMessage,
    strongConcepts = [],
    weakConcepts = [],
    tomorrowFocus,
    tomorrowReason,
    decision,
  } = state || {};

  const [displayScore, setDisplayScore] = useState(0);

  // Count-up animation
  useEffect(() => {
    if (score === 0) return;
    let count = 0;
    const interval = setInterval(() => {
      count += 1;
      setDisplayScore(count);
      if (count >= score) clearInterval(interval);
    }, 180);
    return () => clearInterval(interval);
  }, [score]);

  const color = scoreColor(score, totalQuestions);

  return (
    <div className="max-w-md mx-auto px-5 py-8 pb-20 space-y-6">

      {/* ── Score ── */}
      <div
        data-testid="score-display"
        className="bg-white border border-stone-150 rounded-2xl p-8 text-center shadow-sm"
      >
        <p
          data-testid="score-number"
          className="font-serif font-bold leading-none mb-2 transition-all duration-200"
          style={{ fontSize: '4rem', color }}
        >
          {displayScore} <span className="text-2xl text-ink-muted font-sans font-normal">/ {totalQuestions}</span>
        </p>
        <p
          data-testid="score-label"
          className="text-base font-sans font-semibold text-ink"
        >
          {scoreLabel(score)}
        </p>
      </div>

      {/* ── Encouragement ── */}
      {encouragementMessage && (
        <div
          data-testid="encouragement-box"
          className="rounded-2xl px-6 py-5 border"
          style={{ backgroundColor: '#FDF9F7', borderColor: '#E6B8A2' }}
        >
          <p className="text-sm font-sans text-ink leading-relaxed">
            {encouragementMessage}
          </p>
        </div>
      )}

      {/* ── Strong concepts ── */}
      {strongConcepts.length > 0 && (
        <div data-testid="strong-concepts">
          <p className="text-xs font-sans font-semibold uppercase tracking-widest text-ink-muted mb-2">
            You understood:
          </p>
          <div className="flex flex-wrap gap-2">
            {strongConcepts.map((c, i) => (
              <span
                key={i}
                className="px-3 py-1.5 rounded-full text-xs font-sans font-medium"
                style={{ backgroundColor: '#DCFCE7', color: '#14532D' }}
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Weak concepts ── */}
      {weakConcepts.length > 0 && (
        <div data-testid="weak-concepts">
          <p className="text-xs font-sans font-semibold uppercase tracking-widest text-ink-muted mb-2">
            Still working on:
          </p>
          <div className="flex flex-wrap gap-2">
            {weakConcepts.map((c, i) => (
              <span
                key={i}
                className="px-3 py-1.5 rounded-full text-xs font-sans font-medium"
                style={{ backgroundColor: '#FEF3C7', color: '#92400E' }}
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Tomorrow box ── */}
      {tomorrowFocus && (
        <div
          data-testid="tomorrow-box"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm"
        >
          <p
            className="text-[10px] font-sans uppercase tracking-[0.22em] font-semibold mb-2"
            style={{ color: '#C85A32' }}
          >
            TOMORROW
          </p>
          <p className="text-base font-sans font-bold text-ink mb-1">
            {tomorrowFocus}
          </p>
          {tomorrowReason && (
            <p className="text-sm font-sans text-ink-muted leading-relaxed">
              {tomorrowReason}
            </p>
          )}
        </div>
      )}

      {/* ── Buttons ── */}
      <div className="space-y-3">
        <button
          data-testid="btn-roadmap"
          onClick={() => navigate('/roadmap')}
          className="w-full py-4 rounded-2xl text-white font-sans font-semibold text-sm"
          style={{ backgroundColor: '#C85A32' }}
        >
          See My Roadmap →
        </button>
        <button
          data-testid="btn-home"
          onClick={() => navigate('/today')}
          className="w-full py-4 rounded-2xl font-sans font-semibold text-sm text-ink bg-white border-2 border-stone-150 hover:bg-brand-50 transition-colors"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}
