import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { runRoadmapSuggestionAgent } from '@/lib/agents/roadmapSuggestionAgent';
import { toast } from 'sonner';
import { Loader2, CheckCircle2 } from 'lucide-react';

// ── helpers ────────────────────────────────────────────────────────────────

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

// ── component ──────────────────────────────────────────────────────────────

export default function Result() {
  const { state }  = useLocation();
  const navigate   = useNavigate();
  const { user }   = useAuth();

  const {
    chapter = '',
    subject = '',
    score = 0,
    totalQuestions = 5,
    weakConcepts = [],
    strongConcepts = [],
    encouragementMessage,
    tomorrowFocus,
    tomorrowReason,
    decision,
  } = state || {};

  // Score count-up animation
  const [displayScore, setDisplayScore] = useState(0);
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

  // ── Roadmap suggestion state ───────────────────────────────────────────────

  const [suggLoading,  setSuggLoading]  = useState(true);
  const [suggestion,   setSuggestion]   = useState(null);   // { suggestion, hasChanges, changes[] }
  const [upcomingPlan, setUpcomingPlan] = useState([]);
  const [dismissed,    setDismissed]    = useState(false);
  const [applying,     setApplying]     = useState(false);

  useEffect(() => {
    if (!user || !chapter) { setSuggLoading(false); return; }

    async function loadAndSuggest() {
      try {
        const today = new Date().toISOString().split('T')[0];

        const [{ data: planRows }, { data: profileData }] = await Promise.all([
          supabase
            .from('study_plan')
            .select('id, chapter, subject, class, scheduled_date, day_number, estimated_hours, type, status, reason')
            .eq('student_id', user.id)
            .eq('status', 'pending')
            .gte('scheduled_date', today)
            .order('scheduled_date', { ascending: true })
            .limit(14),
          supabase
            .from('profiles')
            .select('exam_date')
            .eq('id', user.id)
            .single(),
        ]);

        const upcoming = planRows || [];
        setUpcomingPlan(upcoming);

        const result = await runRoadmapSuggestionAgent({
          chapter,
          subject,
          score,
          totalQuestions,
          weakConcepts,
          examDate:     profileData?.exam_date || '',
          upcomingPlan: upcoming,
        });

        setSuggestion(result);
      } catch {
        setSuggestion(null);
      } finally {
        setSuggLoading(false);
      }
    }

    loadAndSuggest();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Accept changes ────────────────────────────────────────────────────────

  async function handleAccept() {
    if (!suggestion?.changes?.length) { setDismissed(true); return; }
    setApplying(true);
    try {
      const today = new Date().toISOString().split('T')[0];

      for (const change of suggestion.changes) {
        if (change.type === 'reschedule') {
          // Find the matching pending row by chapter name
          const row = upcomingPlan.find(r => r.chapter === change.chapter);
          if (row) {
            await supabase
              .from('study_plan')
              .update({ scheduled_date: change.newDate })
              .eq('id', row.id);
          }
        } else if (change.type === 'add_revision') {
          // Insert a new revision session
          const maxDay = upcomingPlan.reduce((m, r) => Math.max(m, r.day_number || 0), 0);
          await supabase.from('study_plan').insert({
            student_id:      user.id,
            chapter:         change.chapter,
            subject:         change.subject || subject,
            day_number:      maxDay + 1,
            scheduled_date:  change.date || today,
            reason:          change.reason || 'Revision — needs more practice',
            estimated_hours: 1,
            type:            'revision',
            status:          'pending',
          });
        }
      }

      toast.success('Roadmap updated!');
      setDismissed(true);
    } catch {
      toast.error('Failed to update roadmap. Try again.');
    } finally {
      setApplying(false);
    }
  }

  const color = scoreColor(score, totalQuestions);
  const showSuggestion = !dismissed && !suggLoading;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-md mx-auto px-5 py-8 pb-24 space-y-6">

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
          {displayScore}{' '}
          <span className="text-2xl text-ink-muted font-sans font-normal">/ {totalQuestions}</span>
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
          <p className="text-base font-sans font-bold text-ink mb-1">{tomorrowFocus}</p>
          {tomorrowReason && (
            <p className="text-sm font-sans text-ink-muted leading-relaxed">{tomorrowReason}</p>
          )}
        </div>
      )}

      {/* ── Roadmap suggestion (loading skeleton) ── */}
      {suggLoading && (
        <div
          data-testid="suggestion-loading"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm animate-pulse"
        >
          <div className="h-3 w-36 bg-stone-150 rounded mb-3" />
          <div className="h-3 w-full bg-stone-150 rounded mb-2" />
          <div className="h-3 w-4/5 bg-stone-150 rounded mb-4" />
          <div className="h-9 w-full bg-stone-150 rounded-xl" />
        </div>
      )}

      {/* ── Roadmap suggestion card ── */}
      {showSuggestion && suggestion && (
        <div
          data-testid="roadmap-suggestion-card"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm animate-fade-in"
        >
          <p
            className="text-[10px] font-sans uppercase tracking-[0.22em] font-semibold mb-3"
            style={{ color: '#C85A32' }}
          >
            Suggested Plan Update
          </p>
          <p className="text-sm font-sans text-ink leading-relaxed mb-5">
            {suggestion.suggestion}
          </p>

          {suggestion.hasChanges ? (
            <div className="space-y-2.5">
              <button
                data-testid="accept-changes-btn"
                onClick={handleAccept}
                disabled={applying}
                className="w-full py-3.5 rounded-2xl text-sm font-sans font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity"
                style={{ backgroundColor: '#C85A32' }}
              >
                {applying ? (
                  <><Loader2 size={14} className="animate-spin" /> Applying...</>
                ) : (
                  <><CheckCircle2 size={15} /> Accept Changes</>
                )}
              </button>
              <button
                data-testid="skip-suggestion-btn"
                onClick={() => setDismissed(true)}
                disabled={applying}
                className="w-full py-2 text-sm font-sans text-ink-muted hover:text-ink transition-colors"
              >
                Skip for now
              </button>
            </div>
          ) : (
            <button
              data-testid="skip-suggestion-btn"
              onClick={() => setDismissed(true)}
              className="w-full py-2 text-sm font-sans text-ink-muted hover:text-ink transition-colors"
            >
              Got it
            </button>
          )}
        </div>
      )}

      {/* ── Nav buttons ── */}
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
