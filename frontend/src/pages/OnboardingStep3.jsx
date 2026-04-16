import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Loader2, ArrowRight } from 'lucide-react';

// ── helpers ────────────────────────────────────────────────────────────────

const MASTERY_COLORS = {
  gap:      { bg: '#FFEAEA', text: '#CC2200', dot: '#FF4444' },
  weak:     { bg: '#FFF4D6', text: '#996600', dot: '#FFB800' },
  moderate: { bg: '#E8F4FF', text: '#1A5FAB', dot: '#3B9EFF' },
  strong:   { bg: '#DDFAF0', text: '#006644', dot: '#00CC88' },
};

const MASTERY_LABELS = { gap: 'Gap', weak: 'Weak', moderate: 'OK', strong: 'Strong' };

function barColor(pct) {
  if (pct < 40)  return '#FF4444';
  if (pct < 70)  return '#FFB800';
  return '#00CC88';
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const diff = new Date(dateStr) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

// ── component ──────────────────────────────────────────────────────────────

export default function OnboardingStep3() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [mastery, setMastery] = useState([]);      // all chapter_mastery rows
  const [totalPlanDays, setTotalPlanDays] = useState(0);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from('profiles').select('name, exam_date').eq('id', user.id).single(),
      supabase.from('chapter_mastery').select('*').eq('student_id', user.id),
      supabase.from('study_plan').select('id', { count: 'exact' }).eq('student_id', user.id),
    ]).then(([{ data: p }, { data: m }, { count }]) => {
      setProfile(p);
      setMastery(m || []);
      setTotalPlanDays(count || 0);
      setLoading(false);
    });
  }, [user]);

  // ── derived data ──────────────────────────────────────────────────────────

  const SUBJECTS = ['Physics', 'Chemistry', 'Maths'];

  const subjectScores = SUBJECTS.reduce((acc, subj) => {
    const rows = mastery.filter(r => r.subject === subj);
    const avg = rows.length
      ? Math.round(rows.reduce((s, r) => s + (r.mastery_score || 0), 0) / rows.length)
      : 0;
    acc[subj] = avg;
    return acc;
  }, {});

  const chaptersNeedingWork = SUBJECTS.reduce((acc, subj) => {
    acc[subj] = mastery.filter(
      r => r.subject === subj && (r.mastery_level === 'gap' || r.mastery_level === 'weak')
    ).length;
    return acc;
  }, {});

  // Group mastery by subject for heatmap
  const heatmapBySubject = SUBJECTS.reduce((acc, subj) => {
    acc[subj] = mastery.filter(r => r.subject === subj);
    return acc;
  }, {});

  const daysLeft = daysUntil(profile?.exam_date);
  const firstName = profile?.name?.split(' ')[0] || 'there';

  // ── render ────────────────────────────────────────────────────────────────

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

  return (
    <div className="min-h-screen bg-canvas px-6 py-12">
      <div className="max-w-xl mx-auto space-y-10">

        {/* ── 1. Heading ── */}
        <div>
          <p className="text-xs font-sans uppercase tracking-[0.2em] font-semibold text-brand-500 mb-3">
            DIAGNOSTIC RESULTS
          </p>
          <h1 className="text-3xl font-serif text-ink tracking-tight leading-snug mb-1">
            Here's where you stand,<br />{firstName}
          </h1>
          <p className="text-sm font-sans text-ink-muted">
            Based on your diagnostic test
          </p>
        </div>

        {/* ── 2. Subject Score Bars ── */}
        <div className="bg-white border border-stone-150 rounded-2xl p-6 space-y-5 shadow-sm">
          {SUBJECTS.map(subj => {
            const pct = subjectScores[subj] ?? 0;
            const colour = barColor(pct);
            const needed = chaptersNeedingWork[subj] ?? 0;
            return (
              <div key={subj} data-testid={`subject-bar-${subj.toLowerCase()}`}>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-sm font-sans font-medium text-ink">{subj}</span>
                  <span className="text-sm font-sans font-semibold" style={{ color: colour }}>
                    {pct}%
                  </span>
                </div>
                {/* Bar */}
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${pct}%`, backgroundColor: colour }}
                  />
                </div>
                <p className="text-xs font-sans text-ink-muted mt-1">
                  {needed > 0 ? `${needed} chapter${needed > 1 ? 's' : ''} need work` : 'Looking good!'}
                </p>
              </div>
            );
          })}
        </div>

        {/* ── 3. Chapter Heatmap ── */}
        <div>
          <h2 className="text-lg font-serif text-ink mb-5">Your Knowledge Map</h2>

          <div className="space-y-6">
            {SUBJECTS.map(subj => {
              const rows = heatmapBySubject[subj] || [];
              if (rows.length === 0) return null;
              return (
                <div key={subj}>
                  <p className="text-xs font-sans uppercase tracking-widest text-ink-muted mb-3 font-semibold">
                    {subj}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {rows.map((row, i) => {
                      const level = row.mastery_level || 'gap';
                      const { bg, text, dot } = MASTERY_COLORS[level] || MASTERY_COLORS.gap;
                      return (
                        <span
                          key={row.chapter}
                          data-testid={`chip-${row.chapter}`}
                          title={`${row.chapter} — ${MASTERY_LABELS[level]}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans font-medium opacity-0"
                          style={{
                            backgroundColor: bg,
                            color: text,
                            animationName: 'fadeInChip',
                            animationDuration: '0.35s',
                            animationTimingFunction: 'ease-out',
                            animationFillMode: 'forwards',
                            animationDelay: `${i * 50}ms`,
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

        {/* ── 4. Summary box ── */}
        <div
          className="rounded-2xl px-6 py-5 border"
          style={{ backgroundColor: '#F0EEFF', borderColor: '#D4CFFF' }}
        >
          <p className="text-sm font-sans text-ink leading-relaxed">
            {daysLeft !== null ? (
              <>
                <span className="font-semibold" style={{ color: '#6C63FF' }}>
                  Your exam is in {daysLeft} day{daysLeft !== 1 ? 's' : ''}.
                </span>
                <br />
                We've prioritised your biggest gaps in high-weightage chapters first.
                {totalPlanDays > 0 && (
                  <> Your plan covers <span className="font-semibold">{totalPlanDays} study days</span>.</>
                )}
              </>
            ) : (
              "We've prioritised your biggest gaps in high-weightage chapters first."
            )}
          </p>
        </div>

        {/* ── 5. CTA button ── */}
        <button
          data-testid="start-learning-btn"
          onClick={() => navigate('/today')}
          className="w-full flex items-center justify-center gap-2 text-white rounded-full py-4 font-sans font-semibold text-base transition-all hover:opacity-90 active:scale-[0.98]"
          style={{ backgroundColor: '#6C63FF' }}
        >
          Start Learning
          <ArrowRight size={18} strokeWidth={2} />
        </button>

      </div>

      {/* Chip fade-in keyframes */}
      <style>{`
        @keyframes fadeInChip {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
