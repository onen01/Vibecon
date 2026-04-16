import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import PlanChatDrawer from '@/components/PlanChatDrawer';
import { Loader2, MessageCircle } from 'lucide-react';

// ── helpers ────────────────────────────────────────────────────────────────

function formatDate() {
  const d = new Date();
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
  const day     = d.getDate();
  const month   = d.toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
  return `${weekday}, ${day} ${month}`;
}

// ── component ──────────────────────────────────────────────────────────────

export default function Today() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const [task,       setTask]       = useState(null);
  const [profile,    setProfile]    = useState(null);
  const [mastery,    setMastery]    = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [confirming, setConfirming] = useState(null); // 'complete' | 'skip'
  const [actionMsg,  setActionMsg]  = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [chatOpen,   setChatOpen]   = useState(false);

  // ── Data fetch ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    Promise.all([
      supabase
        .from('study_plan')
        .select('*')
        .eq('student_id', user.id)
        .eq('status', 'pending')
        .order('scheduled_date', { ascending: true })
        .limit(1),
      supabase
        .from('profiles')
        .select('current_streak, exam_date')
        .eq('id', user.id)
        .single(),
    ]).then(async ([{ data: tasks }, { data: profileData }]) => {
      const currentTask = tasks?.[0] || null;
      setTask(currentTask);
      setProfile(profileData || {});

      if (currentTask) {
        const { data: m } = await supabase
          .from('chapter_mastery')
          .select('mastery_level, mastery_score')
          .eq('student_id', user.id)
          .eq('chapter', currentTask.chapter)
          .single();
        setMastery(m || null);
      }

      setLoading(false);
    });
  }, [user, refreshKey]);

  // Scroll chat to bottom on new messages — removed (handled inside drawer)

  // ── Helpers ───────────────────────────────────────────────────────────────

  function showMsg(text) {
    setActionMsg(text);
    setTimeout(() => {
      setActionMsg('');
      setRefreshKey(k => k + 1);
    }, 1600);
  }

  // ── Button handlers ───────────────────────────────────────────────────────

  function handleDone() {
    navigate('/questions', {
      state: {
        chapter:      task.chapter,
        subject:      task.subject,
        masteryLevel: mastery?.mastery_level || 'gap',
        mode:         'normal',
        taskId:       task.id,
      },
    });
  }

  function handleKnowThis() {
    navigate('/questions', {
      state: {
        chapter:      task.chapter,
        subject:      task.subject,
        masteryLevel: mastery?.mastery_level || 'moderate',
        mode:         'fast',
        taskId:       task.id,
      },
    });
  }

  async function handleMarkComplete() {
    try {
      await Promise.all([
        supabase
          .from('chapter_mastery')
          .update({ mastery_level: 'moderate', mastery_score: 70 })
          .eq('student_id', user.id)
          .eq('chapter', task.chapter),
        supabase
          .from('study_plan')
          .update({ status: 'completed' })
          .eq('id', task.id),
      ]);

      const { data: p } = await supabase
        .from('profiles')
        .select('total_chapters_complete')
        .eq('id', user.id)
        .single();
      await supabase
        .from('profiles')
        .update({ total_chapters_complete: (p?.total_chapters_complete || 0) + 1 })
        .eq('id', user.id);

      showMsg('Chapter marked complete!');
    } catch (err) {
      setActionMsg('Error: ' + err.message);
    }
  }

  async function handleTooHard() {
    try {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];

      const { data: maxDayRow } = await supabase
        .from('study_plan')
        .select('day_number')
        .eq('student_id', user.id)
        .order('day_number', { ascending: false })
        .limit(1)
        .single();

      await Promise.all([
        supabase.from('study_plan').update({ status: 'rescheduled' }).eq('id', task.id),
        supabase.from('study_plan').insert({
          student_id:      user.id,
          day_number:      (maxDayRow?.day_number || 0) + 1,
          scheduled_date:  tomorrowStr,
          chapter:         task.chapter,
          subject:         task.subject,
          class:           task.class,
          reason:          'Rescheduled — needs more preparation',
          estimated_hours: task.estimated_hours || 2,
          type:            'prerequisite',
          priority_score:  task.priority_score || 5,
          status:          'pending',
        }),
      ]);

      showMsg("Got it. We'll come back to this.");
    } catch (err) {
      setActionMsg('Error: ' + err.message);
    }
  }

  async function handleSkip() {
    try {
      await Promise.all([
        supabase.from('study_plan').update({ status: 'skipped' }).eq('id', task.id),
        supabase.from('profiles').update({ current_streak: 0 }).eq('id', user.id),
      ]);
      showMsg('See you tomorrow.');
    } catch (err) {
      setActionMsg('Error: ' + err.message);
    }
  }

  // ── Chat ── handled by PlanChatDrawer component

  // ── Loading ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-brand-400" />
      </div>
    );
  }

  const streak = profile?.current_streak || 0;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-canvas flex flex-col">

      {/* ── Date + streak ── */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <p
          data-testid="today-date"
          className="text-xs font-sans font-semibold tracking-[0.18em] text-ink-muted"
        >
          {formatDate()}
        </p>
        <div data-testid="streak-display">
          {streak > 0 ? (
            <span className="text-sm font-sans font-medium text-ink">
              🔥 {streak} day{streak !== 1 ? 's' : ''}
            </span>
          ) : (
            <span className="text-xs font-sans text-ink-muted">Start your streak today</span>
          )}
        </div>
      </div>

      {/* ── No task state ── */}
      {!task ? (
        <div className="flex-1 flex items-center justify-center px-6">
          <div
            data-testid="no-task-message"
            className="text-center max-w-xs bg-white border border-stone-150 rounded-2xl px-8 py-10 shadow-sm"
          >
            <p className="text-2xl mb-3">📚</p>
            <p className="text-sm font-sans text-ink-muted leading-relaxed">
              Your plan is being prepared.<br />Check back in a moment.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 px-5 pb-36 space-y-4">

          {/* ── Today card ── */}
          <div
            data-testid="today-card"
            className="bg-white border border-stone-150 rounded-2xl p-6 shadow-sm animate-fade-in"
          >
            <p
              className="text-[10px] font-sans uppercase tracking-[0.22em] font-semibold mb-3"
              style={{ color: '#C85A32' }}
            >
              TODAY
            </p>
            <h1
              data-testid="chapter-name"
              className="text-2xl font-serif text-ink font-bold leading-snug mb-1"
            >
              {task.chapter}
            </h1>
            <p
              data-testid="subject-class"
              className="text-sm font-sans text-ink-muted mb-5"
            >
              {task.subject} &bull; Class {task.class || '—'}
            </p>

            <div className="border-t border-stone-150 my-4" />

            <p className="text-[10px] font-sans uppercase tracking-[0.18em] font-semibold text-ink-muted mb-1.5">
              Why today?
            </p>
            <p
              data-testid="reason-text"
              className="text-sm font-sans text-ink leading-relaxed mb-5"
            >
              {task.reason}
            </p>

            <p className="text-xs font-sans text-ink-muted">
              Est. {task.estimated_hours} hour{task.estimated_hours !== 1 ? 's' : ''}
            </p>
          </div>

          {/* ── Action buttons ── */}
          <div className="space-y-2.5">

            {/* Primary: Done */}
            <button
              data-testid="btn-done"
              onClick={handleDone}
              className="w-full py-4 rounded-2xl font-sans font-semibold text-sm text-white"
              style={{ backgroundColor: '#C85A32', transition: 'opacity 0.15s' }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '0.88')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
            >
              ✅ Done — Test Me Now
            </button>

            {/* Secondary: I Already Know This */}
            <button
              data-testid="btn-know-this"
              onClick={handleKnowThis}
              className="w-full py-4 rounded-2xl font-sans font-semibold text-sm text-ink bg-white border-2 border-stone-150 hover:bg-brand-50 transition-colors"
            >
              ⚡ I Already Know This
            </button>

            {/* Secondary: Mark as Completed */}
            <button
              data-testid="btn-mark-complete"
              onClick={() => setConfirming('complete')}
              className="w-full py-4 rounded-2xl font-sans font-semibold text-sm text-ink bg-white border-2 border-stone-150 hover:bg-brand-50 transition-colors"
            >
              ☑️ Mark as Completed
            </button>

            {/* Secondary: Too Hard */}
            <button
              data-testid="btn-too-hard"
              onClick={handleTooHard}
              className="w-full py-4 rounded-2xl font-sans font-semibold text-sm text-ink bg-white border-2 border-stone-150 hover:bg-brand-50 transition-colors"
            >
              😰 Too Hard
            </button>

            {/* Text: Skip */}
            <button
              data-testid="btn-skip"
              onClick={() => setConfirming('skip')}
              className="w-full py-3 text-sm font-sans text-ink-muted hover:text-ink transition-colors"
            >
              ⏭ Skip Today
            </button>
          </div>
        </div>
      )}

      {/* ── Action message toast ── */}
      {actionMsg && (
        <div
          data-testid="action-msg"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-white border border-stone-150 shadow-xl rounded-2xl px-6 py-3 text-sm font-sans font-medium text-ink whitespace-nowrap"
        >
          {actionMsg}
        </div>
      )}

      {/* ── Confirmation modal: Mark Complete ── */}
      {confirming === 'complete' && (
        <div className="fixed inset-0 bg-black/25 backdrop-blur-sm z-40 flex items-end justify-center px-4 pb-8">
          <div
            data-testid="confirm-complete-modal"
            className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-fade-in"
          >
            <h3 className="font-serif text-ink text-lg mb-1">Mark as complete?</h3>
            <p className="text-sm font-sans text-ink-muted mb-6 leading-relaxed">
              Mastery will be set to <strong>moderate</strong> without answering questions.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirming(null)}
                className="flex-1 py-3 rounded-xl border border-stone-150 text-sm font-sans text-ink-muted hover:text-ink transition-colors"
              >
                Cancel
              </button>
              <button
                data-testid="confirm-complete-btn"
                onClick={() => { setConfirming(null); handleMarkComplete(); }}
                className="flex-1 py-3 rounded-xl text-white text-sm font-sans font-semibold"
                style={{ backgroundColor: '#C85A32' }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirmation modal: Skip ── */}
      {confirming === 'skip' && (
        <div className="fixed inset-0 bg-black/25 backdrop-blur-sm z-40 flex items-end justify-center px-4 pb-8">
          <div
            data-testid="confirm-skip-modal"
            className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-fade-in"
          >
            <h3 className="font-serif text-ink text-lg mb-1">Skip today?</h3>
            <p className="text-sm font-sans text-ink-muted mb-6 leading-relaxed">
              Your streak will reset to <strong>0</strong>.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirming(null)}
                className="flex-1 py-3 rounded-xl border border-stone-150 text-sm font-sans text-ink-muted hover:text-ink transition-colors"
              >
                Cancel
              </button>
              <button
                data-testid="confirm-skip-btn"
                onClick={() => { setConfirming(null); handleSkip(); }}
                className="flex-1 py-3 rounded-xl text-white text-sm font-sans font-semibold"
                style={{ backgroundColor: '#6C63FF' }}
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Plan Chat Drawer ── */}
      <PlanChatDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        task={task}
        profile={profile}
        user={user}
        onApplied={() => setRefreshKey(k => k + 1)}
      />

      {/* ── Chat toggle button — hidden while drawer is open ── */}
      <button
        data-testid="chat-toggle-btn"
        onClick={() => setChatOpen(o => !o)}
        style={{ display: chatOpen ? 'none' : undefined }}
        className="fixed bottom-5 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-full text-white text-sm font-sans font-medium shadow-lg"
        style={{ backgroundColor: '#C85A32', transition: 'opacity 0.15s, transform 0.1s' }}
        onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
        onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
      >
        <MessageCircle size={15} strokeWidth={2} />
        💬 Update My Plan
      </button>
    </div>
  );
}
