import { useState } from 'react';
import { X, Loader2, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { runPlanChatAgent } from '@/lib/agents/planChatAgent';
import { runAdaptivePlannerAgent } from '@/lib/agents/adaptivePlannerAgent';
import { toast } from 'sonner';

const CHIPS = [
  "Need a break 🛏",
  "Skip a chapter ⏭",
  "Focus on one subject",
  "Feeling burnt out 😴",
];

export default function PlanChatDrawer({ isOpen, onClose, task, profile, user, onApplied }) {
  const [input,    setInput]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [applying, setApplying] = useState(false);

  function handleClose() {
    if (applying) return;
    setInput('');
    setAiResult(null);
    setLoading(false);
    onClose();
  }

  async function handleSend() {
    const text = input.trim();
    if (!text || loading) return;
    setLoading(true);
    setAiResult(null);
    try {
      const result = await runPlanChatAgent(text, task, profile?.exam_date);
      setAiResult(result);
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleApply() {
    if (!aiResult || applying) return;

    // STEP 1 — Show loading immediately, drawer stays open
    setApplying(true);

    try {
      const today = new Date().toISOString().split('T')[0];

      // STEP 2 — Fetch everything needed for full plan regeneration
      const [
        { data: masteryRows,  error: mErr  },
        { data: planRows,     error: pErr  },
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

      // Calculate start date (e.g. after a break)
      let startFromDate = null;
      const pauseDays = Math.max(0, aiResult.pauseDays || 0);
      if (pauseDays > 0) {
        const d = new Date();
        d.setDate(d.getDate() + pauseDays + 1); // day AFTER the break ends
        startFromDate = d.toISOString().split('T')[0];
      }

      // STEP 3 — Regenerate entire pending plan via adaptive planner
      console.log('[PlanChat] Regenerating plan. start:', startFromDate || 'tomorrow');

      const regenResult = await runAdaptivePlannerAgent({
        masteryRows:      masteryRows || [],
        pendingPlanChapters,
        completedChapters,
        examDate:         profileData?.exam_date || profile?.exam_date || '',
        hoursPerDay:      profileData?.hours_per_day || 2,
        userConstraint:   `${input.trim()} — ${aiResult.planChange || ''}`,
        startFromDate,
      });

      const newPlan = regenResult?.plan || [];
      if (!newPlan.length) throw new Error('AI returned an empty plan. Please try again.');

      console.log('[PlanChat] New plan:', newPlan.length, 'rows. Saving…');

      // STEP 4 — Delete all pending rows except today's (includes stale past rows)
      const { error: deleteErr } = await supabase
        .from('study_plan')
        .delete()
        .eq('student_id', user.id)
        .eq('status', 'pending')
        .neq('scheduled_date', today);

      if (deleteErr) throw new Error('Failed to clear old plan: ' + deleteErr.message);

      // STEP 5 — Insert regenerated plan in batches
      const rows = newPlan.map(row => ({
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

      // STEP 6 — Log to plan_chat
      const { error: chatErr } = await supabase.from('plan_chat').insert({
        student_id:   user.id,
        user_message: input.trim(),
        ai_response:  aiResult.responseMessage,
        plan_change:  aiResult.planChange,
      });
      if (chatErr) console.error('[PlanChat] plan_chat log failed:', chatErr.message);

      // STEP 7 — Refresh parent + close
      onApplied?.();
      toast.success('Your plan has been updated!');
      handleClose();

    } catch (err) {
      console.error('[PlanChat] handleApply error:', err.message);
      toast.error(err.message || 'Could not update plan. Try again.');
      // Drawer stays open — user can retry
    } finally {
      setApplying(false);
    }
  }

  // Only mount when open — the container's onClick handles overlay dismiss,
  // the drawer panel stops propagation so inner clicks never reach the overlay.
  if (!isOpen) return null;

  return (
    <div
      data-testid="plan-chat-overlay"
      className="fixed inset-0 z-50 flex items-end"
      onClick={handleClose}
    >
      {/* Dark backdrop */}
      <div className="absolute inset-0 bg-black/40" />

      {/* Drawer panel — stopPropagation keeps all inner clicks inside the panel */}
      <div
        data-testid="plan-chat-drawer"
        className="relative w-full bg-white rounded-t-3xl shadow-2xl flex flex-col animate-slide-up"
        style={{ height: '60vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="w-10 h-1 bg-stone-200 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-4 pb-3 shrink-0">
          <div>
            <h2
              data-testid="drawer-title"
              className="text-lg font-serif font-bold text-ink"
            >
              Update My Plan
            </h2>
            <p className="text-xs font-sans text-ink-muted mt-0.5 leading-relaxed">
              Tell me what's going on. I'll adjust your plan.
            </p>
          </div>
          <button
            data-testid="drawer-close-btn"
            onClick={handleClose}
            className="text-ink-muted hover:text-ink transition-colors mt-0.5 p-0.5"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 flex flex-col px-6 overflow-hidden min-h-0">

          {/* ── INPUT STEP ── */}
          {!aiResult && !loading && (
            <>
              {/* Quick chips */}
              <div
                data-testid="chips-row"
                className="flex gap-2 overflow-x-auto pb-2 shrink-0 -mx-6 px-6"
                style={{ scrollbarWidth: 'none' }}
              >
                {CHIPS.map(chip => (
                  <button
                    key={chip}
                    data-testid={`chip-${chip.split(' ')[0].toLowerCase()}`}
                    onClick={() => setInput(chip)}
                    className={`shrink-0 px-3 py-1.5 rounded-full border text-xs font-sans font-medium transition-colors ${
                      input === chip
                        ? 'text-white border-brand-400'
                        : 'bg-white border-stone-150 text-ink-muted hover:border-brand-300 hover:text-ink'
                    }`}
                    style={input === chip ? { backgroundColor: '#C85A32' } : {}}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Textarea */}
              <textarea
                data-testid="plan-chat-textarea"
                value={input}
                onChange={e => setInput(e.target.value.slice(0, 300))}
                placeholder={"e.g. I have exams this week,\ncan't study for 4 days"}
                className="flex-1 mt-3 w-full resize-none text-sm font-sans text-ink bg-surface-secondary border border-stone-150 rounded-2xl p-4 focus:outline-none focus:border-brand-300 placeholder-ink-muted leading-relaxed min-h-0"
              />

              {/* Footer: char count + send */}
              <div className="flex items-center justify-between pt-3 pb-5 shrink-0">
                <span className="text-xs font-sans text-ink-muted">{input.length}/300</span>
                <button
                  data-testid="plan-chat-send-btn"
                  onClick={handleSend}
                  disabled={!input.trim()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-sans font-semibold text-white disabled:opacity-40 transition-opacity"
                  style={{ backgroundColor: '#C85A32' }}
                >
                  Send →
                </button>
              </div>
            </>
          )}

          {/* ── TYPING INDICATOR ── */}
          {loading && (
            <div
              data-testid="typing-indicator"
              className="flex-1 flex flex-col items-center justify-center gap-3"
            >
              <div className="flex gap-1.5">
                <span className="w-2 h-2 rounded-full bg-brand-300 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 rounded-full bg-brand-300 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 rounded-full bg-brand-300 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
              <p className="text-sm font-sans text-ink-muted">Adjusting your plan...</p>
            </div>
          )}

          {/* ── AI RESPONSE ── */}
          {aiResult && !loading && (
            <div className="flex-1 flex flex-col overflow-y-auto min-h-0">
              <div
                data-testid="ai-response-card"
                className="bg-brand-50 border border-brand-100 rounded-2xl p-5 mt-2"
              >
                <p className="text-[10px] font-sans uppercase tracking-[0.18em] font-semibold text-brand-500 mb-2">
                  Here's what I'm changing:
                </p>
                <p className="text-sm font-sans text-ink leading-relaxed">
                  {aiResult.planChange || aiResult.responseMessage}
                </p>
              </div>

              {/* Action buttons */}
              <div className="space-y-2.5 pb-6 pt-4 mt-auto shrink-0">
                <button
                  data-testid="apply-change-btn"
                  onClick={handleApply}
                  disabled={applying}
                  className="w-full py-3.5 rounded-2xl text-sm font-sans font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity"
                  style={{ backgroundColor: '#C85A32' }}
                >
                  {applying ? (
                    <><Loader2 size={14} className="animate-spin" /> Regenerating plan...</>
                  ) : (
                    <><CheckCircle2 size={15} /> Apply This Change</>
                  )}
                </button>
                <button
                  data-testid="never-mind-btn"
                  onClick={handleClose}
                  disabled={applying}
                  className="w-full py-3.5 rounded-2xl text-sm font-sans text-ink-muted hover:text-ink border border-stone-150 hover:bg-surface-secondary transition-colors"
                >
                  Never mind
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
