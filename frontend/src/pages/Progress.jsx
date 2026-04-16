import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Loader2 } from 'lucide-react';

// ── helpers ────────────────────────────────────────────────────────────────

function daysUntil(dateStr) {
  if (!dateStr) return null;
  return Math.max(0, Math.ceil((new Date(dateStr) - new Date()) / (1000 * 60 * 60 * 24)));
}

const SUBJECT_COLOR = { Physics: '#3B82F6', Chemistry: '#22C55E', Maths: '#F59E0B' };

function scoreColor(score) {
  if (score >= 4) return '#22C55E';
  if (score >= 2) return '#F59E0B';
  return '#EF4444';
}

function subjectAvg(masteryRows, subject) {
  const rows = masteryRows.filter(m => m.subject === subject);
  if (!rows.length) return 0;
  return Math.round(rows.reduce((s, r) => s + (r.mastery_score || 0), 0) / rows.length);
}

// ── component ──────────────────────────────────────────────────────────────

export default function Progress() {
  const { user } = useAuth();

  const [profile,   setProfile]   = useState(null);
  const [mastery,   setMastery]   = useState([]);
  const [sessions,  setSessions]  = useState([]);
  const [planStats, setPlanStats] = useState({ total: 0, completed: 0 });
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    if (!user) return;

    Promise.all([
      supabase
        .from('profiles')
        .select('current_streak, longest_streak, total_chapters_complete, exam_date')
        .eq('id', user.id)
        .single(),
      supabase
        .from('chapter_mastery')
        .select('subject, mastery_score')
        .eq('student_id', user.id),
      supabase
        .from('daily_sessions')
        .select('session_date, chapter, subject, score')
        .eq('student_id', user.id)
        .order('session_date', { ascending: false })
        .limit(7),
      supabase
        .from('study_plan')
        .select('status')
        .eq('student_id', user.id),
    ]).then(([{ data: p }, { data: m }, { data: s }, { data: plan }]) => {
      setProfile(p || {});
      setMastery(m || []);
      setSessions(s || []);
      setPlanStats({
        total:     plan?.length || 0,
        completed: plan?.filter(r => r.status === 'completed').length || 0,
      });
      setLoading(false);
    });
  }, [user]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const physicsAvg  = subjectAvg(mastery, 'Physics');
  const chemAvg     = subjectAvg(mastery, 'Chemistry');
  const mathsAvg    = subjectAvg(mastery, 'Maths');
  const daysLeft    = daysUntil(profile?.exam_date);
  const predicted   = physicsAvg + chemAvg + mathsAvg; // 0–300

  const todayStr        = new Date().toISOString().split('T')[0];
  const todaySessions   = sessions.filter(s => s.session_date === todayStr);
  const prevSessions    = sessions.filter(s => s.session_date !== todayStr);
  const todayAvg        = todaySessions.length ? todaySessions.reduce((s, r) => s + r.score, 0) / todaySessions.length : null;
  const prevAvg         = prevSessions.length  ? prevSessions.reduce((s, r) => s + r.score, 0)  / prevSessions.length  : null;
  const isImproving     = todayAvg !== null && (prevAvg === null || todayAvg > prevAvg);

  const chapsDone = profile?.total_chapters_complete ?? planStats.completed;

  // ── Loading ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-brand-400" />
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-lg mx-auto px-5 py-6 pb-20 space-y-5">

      {/* ── 3 stat cards ── */}
      <div data-testid="stat-cards" className="grid grid-cols-3 gap-3">
        {[
          { emoji: '🔥', value: profile?.current_streak || 0, label: 'day streak', testid: 'streak-card' },
          { emoji: '📚', value: chapsDone,                     label: 'chapters done', testid: 'chapters-card' },
          { emoji: '📅', value: daysLeft ?? '—',              label: 'days left',    testid: 'days-card' },
        ].map(({ emoji, value, label, testid }) => (
          <div
            key={testid}
            data-testid={testid}
            className="bg-white border border-stone-150 rounded-2xl px-3 py-4 text-center shadow-sm"
          >
            <p className="text-xl mb-1">{emoji}</p>
            <p className="text-2xl font-serif font-bold text-ink leading-none">{value}</p>
            <p className="text-[10px] font-sans text-ink-muted mt-1 leading-tight">{label}</p>
          </div>
        ))}
      </div>

      {/* ── Subject mastery ── */}
      <div
        data-testid="subject-mastery"
        className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm"
      >
        <h2 className="text-base font-sans font-semibold text-ink mb-5">Subject Mastery</h2>
        <div className="space-y-4">
          {[['Physics', physicsAvg], ['Chemistry', chemAvg], ['Maths', mathsAvg]].map(([subj, avg]) => (
            <div key={subj} data-testid={`mastery-${subj.toLowerCase()}`}>
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-sm font-sans text-ink">{subj}</span>
                <span
                  className="text-sm font-sans font-semibold"
                  style={{ color: SUBJECT_COLOR[subj] }}
                >
                  {avg}%
                </span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width:           `${avg}%`,
                    backgroundColor: SUBJECT_COLOR[subj],
                    transition:      'width 0.7s ease-out',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Predicted score ── */}
      <div
        data-testid="predicted-score"
        className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm text-center"
      >
        <p className="text-xs font-sans font-semibold uppercase tracking-[0.18em] text-ink-muted mb-3">
          Predicted Score
        </p>
        <p
          data-testid="score-value"
          className="font-serif font-bold leading-none mb-2"
          style={{ fontSize: '3.25rem', color: '#C85A32' }}
        >
          {predicted}
          <span className="text-xl font-sans font-normal text-ink-muted"> / 300</span>
        </p>
        {isImproving && (
          <p className="text-sm font-sans font-semibold text-green-600 mb-1">↑ improving</p>
        )}
        <p className="text-xs font-sans text-ink-muted">Updates daily</p>
      </div>

      {/* ── Recent activity ── */}
      {sessions.length > 0 ? (
        <div
          data-testid="recent-activity"
          className="bg-white border border-stone-150 rounded-2xl p-5 shadow-sm"
        >
          <h2 className="text-base font-sans font-semibold text-ink mb-4">Recent Activity</h2>
          <div className="space-y-3">
            {sessions.map((session, i) => {
              const dt = new Date(session.session_date + 'T00:00:00');
              const dateLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
              return (
                <div key={i} data-testid={`session-row-${i}`} className="flex items-center gap-3">
                  <span className="text-xs font-sans text-ink-muted shrink-0 w-14">
                    {dateLabel}
                  </span>
                  <span className="flex-1 text-sm font-sans text-ink truncate">
                    {session.chapter}
                  </span>
                  <span
                    className="shrink-0 text-sm font-sans font-semibold"
                    style={{ color: scoreColor(session.score) }}
                  >
                    {session.score}/5
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div data-testid="no-activity" className="text-center py-10">
          <p className="text-3xl mb-3">📊</p>
          <p className="text-sm font-sans text-ink-muted leading-relaxed">
            No sessions yet.<br />Complete your first chapter to see activity here.
          </p>
        </div>
      )}
    </div>
  );
}
