import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { loadData } from '@/lib/dataLoader';
import { X, Loader2 } from 'lucide-react';

// ── helpers ────────────────────────────────────────────────────────────────

const TODAY_STR = new Date().toISOString().split('T')[0];

function diffDays(dateStr) {
  const a = new Date(TODAY_STR);
  const b = new Date(dateStr);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  return Math.max(0, Math.ceil((new Date(dateStr) - new Date()) / (1000 * 60 * 60 * 24)));
}

function groupLabel(dateStr) {
  const d = diffDays(dateStr);
  if (d >= 0 && d <= 6)  return 'THIS WEEK';
  if (d >= 7 && d <= 13) return 'NEXT WEEK';
  const dt = new Date(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
}

function groupRows(plan) {
  const order = [];
  const map   = {};
  for (const row of plan) {
    const key = groupLabel(row.scheduled_date);
    if (!map[key]) { map[key] = []; order.push(key); }
    map[key].push(row);
  }
  return order.map(key => ({ label: key, rows: map[key] }));
}

function statusIcon(row) {
  if (row.status === 'completed') return '✅';
  if (row.status === 'rescheduled' || row.type === 'revision') return '🔄';
  if (row.scheduled_date === TODAY_STR) return '📍';
  return '⬜';
}

function rightLabel(row) {
  const d = diffDays(row.scheduled_date);
  if (row.scheduled_date === TODAY_STR) return 'Today';
  if (d < 0) {
    const dt = new Date(row.scheduled_date);
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return `In ${d} day${d !== 1 ? 's' : ''}`;
}

const SUBJECT_PILL = {
  Physics:   { bg: '#DBEAFE', text: '#1E40AF' },
  Chemistry: { bg: '#DCFCE7', text: '#14532D' },
  Maths:     { bg: '#FEF3C7', text: '#92400E' },
};

const MASTERY_LABEL = { gap: 'Knowledge Gap', weak: 'Needs Work', moderate: 'Developing', strong: 'Mastered' };
const MASTERY_COLOR = (score) => {
  if (!score) return '#E5E7EB';
  if (score <= 10) return '#EF4444';
  if (score <= 35) return '#F59E0B';
  if (score <= 65) return '#6C63FF';
  return '#22C55E';
};
const WEIGHTAGE_LABEL = { very_high: 'Very High', high: 'High', medium: 'Medium', low: 'Low' };
const WEIGHTAGE_DOT   = { very_high: '#EF4444', high: '#F59E0B', medium: '#6C63FF', low: '#22C55E' };

// ── component ──────────────────────────────────────────────────────────────

export default function Roadmap() {
  const { user } = useAuth();

  const [plan,         setPlan]         = useState([]);
  const [profile,      setProfile]      = useState(null);
  const [masteryMap,   setMasteryMap]   = useState({});
  const [weightageData, setWeightageData] = useState({});
  const [prerequisites, setPrerequisites] = useState({});
  const [loading,      setLoading]      = useState(true);
  const [selected,     setSelected]     = useState(null); // row for bottom sheet

  useEffect(() => {
    if (!user) return;

    Promise.all([
      supabase.from('study_plan').select('*').eq('student_id', user.id).order('scheduled_date', { ascending: true }),
      supabase.from('profiles').select('exam_date').eq('id', user.id).single(),
      supabase.from('chapter_mastery').select('chapter, mastery_level, mastery_score').eq('student_id', user.id),
      loadData('weightage'),
      loadData('prerequisites'),
    ]).then(([{ data: planData }, { data: profileData }, { data: masteryData }, wData, prereqData]) => {
      setPlan((planData || []).slice().sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date)));
      setProfile(profileData || {});
      setWeightageData(wData || {});
      setPrerequisites(prereqData || {});

      const mMap = {};
      for (const m of masteryData || []) mMap[m.chapter] = m;
      setMasteryMap(mMap);

      setLoading(false);
    });
  }, [user]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const daysLeft       = daysUntil(profile?.exam_date);
  const totalChapters  = plan.length;
  const doneChapters   = plan.filter(r => r.status === 'completed').length;
  const groups         = groupRows(plan);

  // ── Bottom sheet data ─────────────────────────────────────────────────────

  const sheetMastery = selected ? masteryMap[selected.chapter] : null;
  const sheetWeightage = selected
    ? weightageData[selected.subject]?.[selected.chapter]?.weightage
    : null;
  const sheetPrereqs = selected
    ? (prerequisites[selected.subject]?.[selected.chapter] || [])
    : [];

  // ── Loading ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-brand-400" />
      </div>
    );
  }

  // ── Empty state ───────────────────────────────────────────────────────────

  if (plan.length === 0) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-6">
        <div className="text-center max-w-xs">
          <p className="text-2xl mb-3">🗺️</p>
          <p className="text-sm font-sans text-ink-muted leading-relaxed">
            Your roadmap isn't ready yet.<br />Complete the diagnostic test first.
          </p>
        </div>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-canvas">

      {/* ── Sticky header ── */}
      <div className="sticky top-14 z-30 bg-white border-b border-stone-150 px-5 py-4">
        <h1
          data-testid="roadmap-heading"
          className="text-2xl font-serif text-ink font-bold leading-tight"
        >
          {daysLeft !== null ? `${daysLeft} days to JEE` : 'Your Roadmap'}
        </h1>
        <p
          data-testid="chapters-done"
          className="text-sm font-sans text-ink-muted mt-0.5"
        >
          {doneChapters} of {totalChapters} chapters done
        </p>
      </div>

      {/* ── Plan list ── */}
      <div className="max-w-2xl mx-auto px-4 py-4 pb-20">
        {groups.map(({ label, rows }) => (
          <div key={label} className="mb-6">

            {/* Group header */}
            <p className="text-[10px] font-sans font-semibold uppercase tracking-[0.2em] text-ink-muted mb-2 px-1">
              {label}
            </p>

            {/* Rows */}
            <div className="space-y-1">
              {rows.map(row => {
                const isToday = row.scheduled_date === TODAY_STR;
                return (
                  <button
                    key={row.id || `${row.day_number}-${row.chapter}`}
                    data-testid={`plan-row-${row.day_number}`}
                    onClick={() => setSelected(row)}
                    className={`w-full text-left flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
                      isToday
                        ? 'bg-brand-50 border-l-[3px]'
                        : 'bg-white hover:bg-stone-50 border border-stone-150'
                    }`}
                    style={isToday ? { borderLeftColor: '#C85A32', borderTop: '1px solid #EAE6E1', borderRight: '1px solid #EAE6E1', borderBottom: '1px solid #EAE6E1' } : {}}
                  >
                    {/* Status icon */}
                    <span className="text-base shrink-0">{statusIcon(row)}</span>

                    {/* Chapter name */}
                    <span className={`flex-1 text-sm font-sans truncate ${isToday ? 'font-semibold text-ink' : 'text-ink'}`}>
                      {row.chapter}
                    </span>

                    {/* Subject pill */}
                    <span
                      className="shrink-0 text-[10px] font-sans font-semibold px-2 py-0.5 rounded-full"
                      style={SUBJECT_PILL[row.subject] || { bg: '#F3F1ED', text: '#6B6661' }}
                    >
                      {row.subject}
                    </span>

                    {/* Right label */}
                    <span
                      className={`shrink-0 text-xs font-sans ${isToday ? 'font-semibold text-brand-400' : 'text-ink-muted'}`}
                    >
                      {isToday ? '← TODAY' : rightLabel(row)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* ── Bottom sheet overlay ── */}
      {selected && (
        <div
          data-testid="sheet-overlay"
          className="fixed inset-0 z-50 flex items-end"
          onClick={() => setSelected(null)}
        >
          {/* dark bg */}
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" />

          {/* Sheet panel */}
          <div
            data-testid="chapter-detail-sheet"
            className="relative w-full bg-white rounded-t-2xl shadow-2xl px-6 pt-5 pb-10 max-h-[80vh] overflow-y-auto animate-fade-in"
            onClick={e => e.stopPropagation()}
          >
            {/* Drag handle */}
            <div className="w-10 h-1 bg-stone-200 rounded-full mx-auto mb-5" />

            {/* Close button */}
            <button
              onClick={() => setSelected(null)}
              className="absolute top-4 right-4 text-ink-muted hover:text-ink transition-colors"
            >
              <X size={18} />
            </button>

            {/* Chapter + subject */}
            <div className="mb-5">
              <span
                className="inline-block text-xs font-sans font-semibold px-2.5 py-1 rounded-full mb-2"
                style={SUBJECT_PILL[selected.subject] || { backgroundColor: '#F3F1ED', color: '#6B6661' }}
              >
                {selected.subject} · Class {selected.class || '—'}
              </span>
              <h2 className="text-xl font-serif font-bold text-ink leading-snug">
                {selected.chapter}
              </h2>
            </div>

            {/* Weightage */}
            {sheetWeightage && (
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xs font-sans text-ink-muted">Weightage:</span>
                <span className="flex items-center gap-1.5 text-xs font-sans font-semibold text-ink">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: WEIGHTAGE_DOT[sheetWeightage] || '#6B6661' }}
                  />
                  {WEIGHTAGE_LABEL[sheetWeightage] || sheetWeightage}
                </span>
              </div>
            )}

            {/* Mastery progress bar */}
            <div className="mb-5">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs font-sans text-ink-muted">
                  {sheetMastery ? MASTERY_LABEL[sheetMastery.mastery_level] || sheetMastery.mastery_level : 'Not assessed yet'}
                </span>
                <span
                  className="text-xs font-sans font-semibold"
                  style={{ color: MASTERY_COLOR(sheetMastery?.mastery_score) }}
                >
                  {sheetMastery?.mastery_score ?? 0}%
                </span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width:           `${sheetMastery?.mastery_score ?? 0}%`,
                    backgroundColor: MASTERY_COLOR(sheetMastery?.mastery_score),
                  }}
                />
              </div>
            </div>

            {/* Estimated hours */}
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xs font-sans text-ink-muted">Estimated study time:</span>
              <span className="text-xs font-sans font-semibold text-ink">
                {selected.estimated_hours} hour{selected.estimated_hours !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Prerequisites */}
            {sheetPrereqs.length > 0 && (
              <div>
                <p className="text-xs font-sans font-semibold text-ink-muted uppercase tracking-widest mb-2">
                  Prerequisites
                </p>
                <div className="flex flex-wrap gap-2">
                  {sheetPrereqs.map(p => (
                    <span
                      key={p}
                      className="px-3 py-1 text-xs font-sans rounded-full"
                      style={{ backgroundColor: '#F3F1ED', color: '#6B6661' }}
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
