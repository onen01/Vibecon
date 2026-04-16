import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { runAdaptivePlannerAgent } from '@/lib/agents/adaptivePlannerAgent';
import { toast } from 'sonner';
import { Loader2, CheckCircle2, RotateCcw } from 'lucide-react';

// ── helpers ────────────────────────────────────────────────────────────────

function scoreColor(score, total) {
  const pct = total > 0 ? score / total : 0;
  if (pct < 0.4) return '#EF4444';
  if (pct < 0.8) return '#F59E0B';
  return '#22C55E';
}

function scoreLabel(score, total) {
  const pct = total > 0 ? score / total : 0;
  if (pct < 0.4) return 'Needs more practice';
  if (pct < 0.8) return 'Good progress!';
  if (pct < 1)   return 'Great work!';
  return 'Perfect!';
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
    masteryLevel,
    masteryScore,
    weakConcepts = [],
    strongConcepts = [],
    encouragementMessage,
    tomorrowFocus,
    tomorrowReason,
  } = state || {};

  // Score count-up animation
  const [displayScore, setDisplayScore] = useState(0);
  useEffect(() => {
    if (score === 0) { setDisplayScore(0); return; }
    let count = 0;
    const interval = setInterval(() => {
      count += 1;
      setDisplayScore(count);
      if (count >= score) clearInterval(interval);
    }, 180);
    return () => clearInterval(interval);
  }, [score]);

  // ── Roadmap regen state ────────────────────────────────────────────────────
  // 'loading' → 'ready' → 'applying' → 'applied' → 'undoing'
  // 'skipped' and null both hide the card
  const [suggState,   setSuggState]   = useState('loading');
  const [newPlanRows, setNewPlanRows] = useState([]);
  const [planSummary, setPlanSummary] = useState('');
  const [snapshot,    setSnapshot]    = useState([]); // for undo

  useEffect(() => {
    if (!user || !chapter) { setSuggState(null); return; }

    async function generateNewPlan() {
      try {
        const today = new Date().toISOString().split('T')[0];

        const [
          { data: masteryRows,  error: mErr },
          { data: planRows,     error: pErr },
          { data: profileData,  error: prErr },
        ] = await Promise.all([
          supabase
            .from('chapter_mastery')
            .select('chapter, subject, class, mastery_level, mastery_score')
            .eq('student_id', user.id),
          supabase
            .from('study_plan')
            .select('chapter, subject, class, status')
            .eq('student_id', user.id),
          supabase
            .from('profiles')
            .select('exam_date, hours_per_day')
            .eq('id', user.id)
            .single(),
        ]);

        if (mErr)  throw new Error('Could not load mastery: '  + mErr.message);
        if (pErr)  throw new Error('Could not load plan: '     + pErr.message);
        if (prErr) throw new Error('Could not load profile: '  + prErr.message);

        const completedChapters   = (planRows || []).filter(r => r.status === 'completed').map(r => r.chapter);
        const pendingPlanChapters = (planRows || []).filter(r => r.status === 'pending');

        console.log('[Result] Generating adaptive plan.',
          'mastery rows:', (masteryRows || []).length,
          'pending plan chapters:', pendingPlanChapters.length,
          'completed:', completedChapters.length);

        const result = await runAdaptivePlannerAgent({
          masteryRows:          masteryRows || [],
          pendingPlanChapters,
          completedChapters,
          examDate:             profileData?.exam_date || '',
          hoursPerDay:          profileData?.hours_per_day || 2,
        });

        if (!result?.plan?.length) throw new Error('Empty plan returned');

        setNewPlanRows(result.plan);
        setPlanSummary(result.summary || '');
        setSuggState('ready');
      } catch (err) {
        console.error('[Result] Plan generation failed:', err.message);
        setSuggState(null); // hide gracefully
      }
    }

    generateNewPlan();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Accept ────────────────────────────────────────────────────────────────

  async function handleAccept() {
    if (!newPlanRows.length) { setSuggState('skipped'); return; }
    setSuggState('applying');

    try {
      const today = new Date().toISOString().split('T')[0];

      // Save snapshot of current future pending rows (for undo)
      const { data: snapshotRows, error: snapErr } = await supabase
        .from('study_plan')
        .select('*')
        .eq('student_id', user.id)
        .eq('status', 'pending')
        .gt('scheduled_date', today);

      if (snapErr) throw new Error('Could not save snapshot: ' + snapErr.message);
      setSnapshot(snapshotRows || []);

      // Delete ALL pending rows except today's (includes past-dated stale rows)
      const { error: deleteErr } = await supabase
        .from('study_plan')
        .delete()
        .eq('student_id', user.id)
        .eq('status', 'pending')
        .neq('scheduled_date', today);

      if (deleteErr) throw new Error('Could not clear old plan: ' + deleteErr.message);

      // Insert regenerated plan in batches of 50
      const rows = newPlanRows.map(row => ({
        student_id:      user.id,
        day_number:      row.day_number,
        scheduled_date:  row.scheduled_date,
        chapter:         row.chapter,
        subject:         row.subject,
        class:           row.class || '',
        reason:          row.reason,
        estimated_hours: row.estimated_hours,
        type:            row.type || 'new_chapter',
        status:          'pending',
      }));

      for (let i = 0; i < rows.length; i += 50) {
        const { error: insErr } = await supabase
          .from('study_plan')
          .insert(rows.slice(i, i + 50));
        if (insErr) throw new Error('Insert failed: ' + insErr.message);
      }

      setSuggState('applied');
      toast.success('Roadmap updated!');
    } catch (err) {
      console.error('[Result] Accept failed:', err.message);
      toast.error(err.message || 'Failed to update roadmap. Try again.');
      setSuggState('ready');
    }
  }

  // ── Undo ──────────────────────────────────────────────────────────────────

  async function handleUndo() {
    setSuggState('undoing');
    try {
      const today = new Date().toISOString().split('T')[0];

      // Delete newly inserted plan (all pending except today)
      await supabase
        .from('study_plan')
        .delete()
        .eq('student_id', user.id)
        .eq('status', 'pending')
        .neq('scheduled_date', today);

      // Restore snapshot rows (strip id + created_at to avoid conflicts)
      if (snapshot.length) {
        const restoredRows = snapshot.map(({ id, created_at, ...rest }) => rest); // eslint-disable-line no-unused-vars
        const { error: restoreErr } = await supabase
          .from('study_plan')
          .insert(restoredRows);
        if (restoreErr) throw new Error('Restore failed: ' + restoreErr.message);
      }

      toast.success('Changes undone. Previous plan restored.');
      setSuggState('skipped');
    } catch (err) {
      console.error('[Result] Undo failed:', err.message);
      toast.error('Failed to undo. Check your roadmap.');
      setSuggState('applied');
    }
  }

  const color = scoreColor(score, totalQuestions);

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
          className="font-serif font-bold leading-none mb-2"
          style={{ fontSize: '4rem', color }}
        >
          {displayScore}{' '}
          <span className="text-2xl text-ink-muted font-sans font-normal">/ {totalQuestions}</span>
        </p>
        <p className="text-base font-sans font-semibold text-ink">
          {scoreLabel(score, totalQuestions)}
        </p>
        {chapter && (
          <p className="text-xs font-sans text-ink-muted mt-1">{subject} · {chapter}</p>
        )}
      </div>

      {/* ── Encouragement ── */}
      {encouragementMessage && (
        <div
          data-testid="encouragement-box"
          className="rounded-2xl px-6 py-5 border"
          style={{ backgroundColor: '#FDF9F7', borderColor: '#E6B8A2' }}
        >
          <p className="text-sm font-sans text-ink leading-relaxed">{encouragementMessage}</p>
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
              <span key={i} className="px-3 py-1.5 rounded-full text-xs font-sans font-medium"
                style={{ backgroundColor: '#DCFCE7', color: '#14532D' }}>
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
              <span key={i} className="px-3 py-1.5 rounded-full text-xs font-sans font-medium"
                style={{ backgroundColor: '#FEF3C7', color: '#92400E' }}>
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Tomorrow ── */}
      {tomorrowFocus && (
        <div
          data-testid="tomorrow-box"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm"
        >
          <p className="text-[10px] font-sans uppercase tracking-[0.22em] font-semibold mb-2"
            style={{ color: '#C85A32' }}>
            TOMORROW
          </p>
          <p className="text-base font-sans font-bold text-ink mb-1">{tomorrowFocus}</p>
          {tomorrowReason && (
            <p className="text-sm font-sans text-ink-muted leading-relaxed">{tomorrowReason}</p>
          )}
        </div>
      )}

      {/* ── Roadmap regen section ── */}

      {/* Loading skeleton */}
      {suggState === 'loading' && (
        <div
          data-testid="suggestion-loading"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 mb-3">
            <Loader2 size={14} className="animate-spin text-brand-400" />
            <p className="text-xs font-sans text-ink-muted">Regenerating your roadmap...</p>
          </div>
          <div className="space-y-2 animate-pulse">
            <div className="h-3 w-3/4 bg-stone-100 rounded" />
            <div className="h-3 w-full bg-stone-100 rounded" />
            <div className="h-3 w-2/3 bg-stone-100 rounded" />
          </div>
        </div>
      )}

      {/* Suggestion ready — show and await approval */}
      {suggState === 'ready' && (
        <div
          data-testid="roadmap-suggestion-card"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm animate-fade-in"
        >
          <p className="text-[10px] font-sans uppercase tracking-[0.22em] font-semibold mb-3"
            style={{ color: '#C85A32' }}>
            Updated Roadmap Ready
          </p>
          <p className="text-sm font-sans text-ink leading-relaxed mb-5">{planSummary}</p>
          <div className="space-y-2.5">
            <button
              data-testid="accept-changes-btn"
              onClick={handleAccept}
              className="w-full py-3.5 rounded-2xl text-sm font-sans font-semibold text-white flex items-center justify-center gap-2"
              style={{ backgroundColor: '#C85A32' }}
            >
              <CheckCircle2 size={15} /> Accept Changes
            </button>
            <button
              data-testid="skip-suggestion-btn"
              onClick={() => setSuggState('skipped')}
              className="w-full py-2 text-sm font-sans text-ink-muted hover:text-ink transition-colors"
            >
              Skip for now
            </button>
          </div>
        </div>
      )}

      {/* Applying */}
      {suggState === 'applying' && (
        <div
          data-testid="suggestion-applying"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <Loader2 size={18} className="animate-spin text-brand-400 shrink-0" />
            <div>
              <p className="text-sm font-sans font-semibold text-ink">Saving your new roadmap...</p>
              <p className="text-xs font-sans text-ink-muted mt-0.5">Updating {newPlanRows.length} sessions</p>
            </div>
          </div>
        </div>
      )}

      {/* Applied — show what changed + undo option */}
      {(suggState === 'applied' || suggState === 'undoing') && (
        <div
          data-testid="roadmap-applied-card"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm animate-fade-in"
        >
          <p className="text-[10px] font-sans uppercase tracking-[0.22em] font-semibold mb-3"
            style={{ color: '#22C55E' }}>
            Roadmap Updated
          </p>
          <p className="text-sm font-sans text-ink leading-relaxed mb-5">{planSummary}</p>
          <div className="space-y-2.5">
            <button
              data-testid="looks-good-btn"
              onClick={() => setSuggState('skipped')}
              disabled={suggState === 'undoing'}
              className="w-full py-3.5 rounded-2xl text-sm font-sans font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: '#C85A32' }}
            >
              <CheckCircle2 size={15} /> Looks good
            </button>
            <button
              data-testid="undo-changes-btn"
              onClick={handleUndo}
              disabled={suggState === 'undoing'}
              className="w-full py-2.5 text-sm font-sans text-ink-muted hover:text-ink flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {suggState === 'undoing' ? (
                <><Loader2 size={13} className="animate-spin" /> Restoring...</>
              ) : (
                <><RotateCcw size={13} /> Undo changes</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── Nav buttons ── */}
      <div className="space-y-3 pt-2">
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
