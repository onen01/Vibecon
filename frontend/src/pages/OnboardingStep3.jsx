import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Loader2, ArrowRight } from 'lucide-react';

// ── colour helpers ──────────────────────────────────────────────────────────

const CHIP_COLORS = {
  gap:      { bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444' },
  weak:     { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B' },
  moderate: { bg: '#DBEAFE', text: '#1E40AF', dot: '#3B82F6' },
  strong:   { bg: '#DCFCE7', text: '#14532D', dot: '#22C55E' },
};

const CHIP_LABELS = { gap: 'Gap', weak: 'Weak', moderate: 'OK', strong: 'Strong' };

function barColor(pct) {
  if (pct < 40) return '#EF4444';
  if (pct < 70) return '#F59E0B';
  return '#22C55E';
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const diff = new Date(dateStr) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

const SUBJECTS = ['Physics', 'Chemistry', 'Maths'];

// ── component ──────────────────────────────────────────────────────────────

export default function OnboardingStep3() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [mastery, setMastery] = useState([]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase
        .from('profiles')
        .select('name, exam_date, hours_per_day')
        .eq('id', user.id)
        .single(),
      supabase
        .from('chapter_mastery')
        .select('*')
        .eq('student_id', user.id),
    ]).then(([{ data: p, error: pErr }, { data: m, error: mErr }]) => {
      if (pErr) console.error('[Step3] profiles error:', pErr);
      if (mErr) console.error('[Step3] chapter_mastery error:', mErr);
      setProfile(p || {});
      setMastery(m || []);
      setLoading(false);
    });
  }, [user]);

  // ── derived data ──────────────────────────────────────────────────────────

  const subjectScores = SUBJECTS.reduce((acc, subj) => {
    const rows = mastery.filter(r => r.subject === subj);
    acc[subj] = rows.length
      ? Math.round(rows.reduce((s, r) => s + (r.mastery_score || 0), 0) / rows.length)
      : 0;
    return acc;
  }, {});

  const chaptersNeedWork = SUBJECTS.reduce((acc, subj) => {
    acc[subj] = mastery.filter(
      r => r.subject === subj && (r.mastery_level === 'gap' || r.mastery_level === 'weak')
    ).length;
    return acc;
  }, {});

  const heatmapBySubject = SUBJECTS.reduce((acc, subj) => {
    acc[subj] = mastery.filter(r => r.subject === subj);
    return acc;
  }, {});

  const daysLeft = daysUntil(profile?.exam_date);
  const firstName = profile?.name?.split(' ')[0] || 'there';

  // ── loading ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="text-center">
          <Loader2 size={32} className="animate-spin text-brand-400 mx-auto mb-3" />
          <p className="text-sm font-sans text-ink-muted">Loading your results...</p>
        </div>
      </div>
    );
  }

  // ── render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-canvas px-6 py-12">
      <div className="max-w-xl mx-auto space-y-10">

        {/* ── Heading ── */}
        <div>
          <p
            data-testid="step3-label"
            className="text-xs font-sans uppercase tracking-[0.2em] font-semibold mb-3"
            style={{ color: '#C85A32' }}
          >
            DIAGNOSTIC RESULTS
          </p>
          <h1
            data-testid="step3-heading"
            className="text-3xl font-serif text-ink tracking-tight leading-snug mb-1"
          >
            Here's where you stand,<br />{firstName}
          </h1>
          <p className="text-sm font-sans text-ink-muted">Based on your diagnostic</p>
        </div>

        {/* ── Subject Score Bars ── */}
        <div
          data-testid="subject-bars"
          className="bg-white border border-stone-200 rounded-2xl p-6 space-y-6 shadow-sm"
        >
          {SUBJECTS.map(subj => {
            const pct = subjectScores[subj] ?? 0;
            const colour = barColor(pct);
            const needed = chaptersNeedWork[subj] ?? 0;
            return (
              <div key={subj} data-testid={`subject-bar-${subj.toLowerCase()}`}>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-sans font-semibold text-ink">{subj}</span>
                  <span className="text-sm font-sans font-bold" style={{ color: colour }}>
                    {pct}%
                  </span>
                </div>
                <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: colour,
                      transition: 'width 0.8s ease-out',
                    }}
                  />
                </div>
                <p className="text-xs font-sans text-ink-muted mt-1.5">
                  {needed > 0
                    ? `${needed} chapter${needed > 1 ? 's' : ''} need work`
                    : 'Looking good!'}
                </p>
              </div>
            );
          })}
        </div>

        {/* ── Chapter Heatmap ── */}
        <div data-testid="chapter-heatmap">
          <h2 className="text-xl font-serif text-ink mb-6">Your Knowledge Map</h2>

          <div className="space-y-7">
            {SUBJECTS.map(subj => {
              const rows = heatmapBySubject[subj] || [];
              if (rows.length === 0) return null;
              return (
                <div key={subj} data-testid={`heatmap-section-${subj.toLowerCase()}`}>
                  <p className="text-xs font-sans uppercase tracking-widest font-semibold text-ink-muted mb-3">
                    {subj}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {rows.map((row, i) => {
                      const level = row.mastery_level || 'gap';
                      const { bg, text, dot } = CHIP_COLORS[level] || CHIP_COLORS.gap;
                      return (
                        <span
                          key={row.chapter}
                          data-testid={`chip-${row.chapter?.replace(/\s+/g, '-').toLowerCase()}`}
                          title={`${row.chapter} — ${CHIP_LABELS[level]}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans font-medium"
                          style={{
                            backgroundColor: bg,
                            color: text,
                            opacity: 0,
                            animation: `fadeInChip 0.35s ease-out forwards`,
                            animationDelay: `${i * 45}ms`,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: dot }}
                          />
                          {row.chapter}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Summary Box ── */}
        <div
          data-testid="summary-box"
          className="rounded-2xl px-6 py-5 border"
          style={{ backgroundColor: '#F0F4FF', borderColor: '#C7D2FE' }}
        >
          <p className="text-sm font-sans text-ink leading-relaxed">
            {daysLeft !== null && (
              <>
                <span className="font-semibold" style={{ color: '#4F46E5' }}>
                  Your exam is in {daysLeft} day{daysLeft !== 1 ? 's' : ''}.
                </span>
                <br />
              </>
            )}
            We've prioritised your biggest gaps in high-weightage chapters first.
          </p>
        </div>

        {/* ── CTA Button ── */}
        <button
          data-testid="start-learning-btn"
          onClick={() => navigate('/today')}
          className="w-full flex items-center justify-center gap-2 text-white rounded-full py-4 font-sans font-semibold text-base"
          style={{
            backgroundColor: '#C85A32',
            transition: 'opacity 0.15s, transform 0.1s',
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
          onMouseDown={e => (e.currentTarget.style.transform = 'scale(0.98)')}
          onMouseUp={e => (e.currentTarget.style.transform = 'scale(1)')}
        >
          Start Learning
          <ArrowRight size={18} strokeWidth={2.5} />
        </button>

      </div>

      <style>{`
        @keyframes fadeInChip {
          from { opacity: 0; transform: translateY(5px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
