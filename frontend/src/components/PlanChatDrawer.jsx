import { useState } from 'react';
import { X, Loader2, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { runPlanChatAgent } from '@/lib/agents/planChatAgent';
import { runPlanRegeneratorAgent } from '@/lib/agents/planRegeneratorAgent';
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

      // STEP 2 — Fetch pending chapters + mastery data + profile
      const [
        { data: pendingRows,  error: planErr     },
        { data: masteryRows,  error: masteryErr  },
        { data: profileData,  error: profileErr  },
      ] = await Promise.all([
        supabase
          .from('study_plan')
          .select('id, chapter, subject, class, day_number, estimated_hours, type')
          .eq('student_id', user.id)
          .eq('status', 'pending')
          .order('scheduled_date', { ascending: true }),
        supabase
          .from('chapter_mastery')
          .select('chapter, mastery_score, mastery_level')
          .eq('student_id', user.id),
        supabase
          .from('profiles')
          .select('hours_per_day, exam_date')
          .eq('id', user.id)
          .single(),
      ]);

      if (planErr)    throw new Error('Could not load your plan: '    + planErr.message);
      if (masteryErr) throw new Error('Could not load mastery data: ' + masteryErr.message);
      if (profileErr) throw new Error('Could not load profile: '      + profileErr.message);

      if (!pendingRows?.length) throw new Error('No pending chapters found to reschedule.');

      // Build enriched chapter list (mastery data merged in)
      const masteryMap = {};
      for (const m of masteryRows || []) masteryMap[m.chapter] = m;

      const pendingChapters = pendingRows.map(row => ({
        chapter:       row.chapter,
        subject:       row.subject,
        class:         row.class || '',
        mastery_score: masteryMap[row.chapter]?.mastery_score ?? 0,
        mastery_level: masteryMap[row.chapter]?.mastery_level ?? 'gap',
      }));

      // STEP 3 — Regenerate plan via AI
      console.log('[PlanChat] Regenerating plan for', pendingChapters.length, 'chapters…');

      const regenResult = await runPlanRegeneratorAgent({
        userMessage:    input.trim(),
        planChange:     aiResult.planChange,
        action:         aiResult.action,
        pauseDays:      aiResult.pauseDays  || 0,
        skipChapters:   aiResult.skipChapters || [],
        focusSubject:   aiResult.focusSubject || null,
        pendingChapters,
        examDate:       profileData?.exam_date  || profile?.exam_date || '',
        hoursPerDay:    profileData?.hours_per_day || 2,
      });

      const newPlan = regenResult?.plan || [];
      if (!newPlan.length) throw new Error('AI returned an empty plan. Please try again.');

      console.log('[PlanChat] New plan has', newPlan.length, 'rows. Saving…');

      // STEP 4 — Delete ALL pending rows (completed/skipped rows are untouched)
      const { error: deleteErr } = await supabase
        .from('study_plan')
        .delete()
        .eq('student_id', user.id)
        .eq('status', 'pending');

      if (deleteErr) throw new Error('Failed to clear old pending plan: ' + deleteErr.message);

      // STEP 5 — Insert regenerated plan
      const { error: insertErr } = await supabase
        .from('study_plan')
        .insert(
          newPlan.map(row => ({
            student_id:      user.id,
            day_number:      row.day_number,
            scheduled_date:  row.scheduled_date,
            chapter:         row.chapter,
            subject:         row.subject,
            class:           row.class || '',
            reason:          row.reason,
            estimated_hours: row.estimated_hours,
            type:            row.type || 'new_chapter',
            priority_score:  row.priority_score || 5,
            status:          'pending',
          }))
        );

      if (insertErr) throw new Error('Failed to save new plan: ' + insertErr.message);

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
