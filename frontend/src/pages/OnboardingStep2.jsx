import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { runDiagnosticAgent } from '@/lib/agents/diagnosticAgent';
import { runPlannerAgent } from '@/lib/agents/plannerAgent';
import { loadData } from '@/lib/dataLoader';
import { Loader2 } from 'lucide-react';

// ── constants ──────────────────────────────────────────────────────────────

const WEIGHTAGE_POINTS = { very_high: 4, high: 3, medium: 2, low: 1 };
const SUBJECT_COUNTS = { Physics: 7, Chemistry: 6, Maths: 7 };
const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const TOTAL_Q = 20;
const MASTERY_SCORES = { gap: 10, weak: 35, moderate: 65, strong: 90 };
const LOADING_MSGS = [
  'Analysing your answers...',
  'Mapping your knowledge gaps...',
  'Building your roadmap...',
  'Almost ready...',
];

// ── helpers ────────────────────────────────────────────────────────────────

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildQuestions(wData) {
  const selected = [];
  for (const [subject, count] of Object.entries(SUBJECT_COUNTS)) {
    const entries = Object.entries(wData[subject] || {})
      .sort((a, b) => WEIGHTAGE_POINTS[b[1].weightage] - WEIGHTAGE_POINTS[a[1].weightage])
      .slice(0, count);
    for (const [chapter, data] of entries) {
      selected.push({
        chapter,
        subject,
        question: data.diagnosticQuestion,
        options: data.diagnosticOptions,
        correctAnswer: data.diagnosticAnswer,
        difficulty: data.difficulty,
        weightage: data.weightage,
      });
    }
  }
  return shuffle(selected);
}

// ── component ──────────────────────────────────────────────────────────────

export default function OnboardingStep2() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [questions, setQuestions]          = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null); // 'A'|'B'|'C'|'D'|null
  const [skipped, setSkipped] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [profile, setProfile] = useState(null);
  const [preparing, setPreparing] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [error, setError] = useState('');

  // Load JSON data + profile on mount
  useEffect(() => {
    if (!user) return;
    Promise.all([
      loadData('weightage'),
      supabase.from('profiles').select('exam_date, hours_per_day').eq('id', user.id).single(),
    ]).then(([wData, { data: profileData }]) => {
      setQuestions(buildQuestions(wData));
      setProfile(profileData);
      setPreparing(false);
    });
  }, [user]);

  // Rotate loading message while submitting
  useEffect(() => {
    if (!submitting) return;
    const id = setInterval(() => setLoadingMsgIdx(i => (i + 1) % LOADING_MSGS.length), 2000);
    return () => clearInterval(id);
  }, [submitting]);

  // ── derived ──────────────────────────────────────────────────────────────

  const currentQ  = questions[currentIdx];
  const isLast    = currentIdx === TOTAL_Q - 1;
  const canNext   = selectedOption !== null || skipped;
  const progress  = ((currentIdx + 1) / TOTAL_Q) * 100;

  // ── handlers ─────────────────────────────────────────────────────────────

  function makeAnswer(opt) {
    return {
      chapter: currentQ.chapter,
      subject: currentQ.subject,
      selectedAnswer: opt,
      correct: opt !== null && opt === currentQ.correctAnswer,
    };
  }

  function handleSelect(label) {
    setSelectedOption(label);
    setSkipped(false);
  }

  function handleSkip() {
    setSkipped(true);
    setSelectedOption(null);
  }

  function handleNext() {
    const opt = skipped ? null : selectedOption;
    const newAnswers = [...answers, makeAnswer(opt)];
    setAnswers(newAnswers);

    if (isLast) {
      submitTest(newAnswers);
    } else {
      setCurrentIdx(i => i + 1);
      setSelectedOption(null);
      setSkipped(false);
    }
  }

  async function submitTest(finalAnswers) {
    setSubmitting(true);
    setError('');

    try {
      console.log('[Step2] Submit started. Total answers:', finalAnswers.length);
      console.log('[Step2] Answers:', JSON.stringify(finalAnswers));

      // Load data files
      console.log('[Step2] Loading weightage + prerequisites JSON...');
      const [weightageData, prerequisites] = await Promise.all([
        loadData('weightage'),
        loadData('prerequisites'),
      ]);
      console.log('[Step2] Data loaded. Subjects in weightage:', Object.keys(weightageData));

      // 1. Diagnostic agent → heatmap + subject scores
      console.log('[Step2] Calling diagnostic agent...');
      const diagnosticResult = await runDiagnosticAgent(finalAnswers);
      console.log('[Step2] Diagnostic result:', JSON.stringify(diagnosticResult));
      const { heatmap } = diagnosticResult;
      if (!heatmap) throw new Error('Diagnostic agent returned no heatmap');

      // 2. Planner agent → day-by-day plan
      console.log('[Step2] Calling planner agent. exam_date:', profile?.exam_date, 'hours:', profile?.hours_per_day);
      const planResult = await runPlannerAgent(
        heatmap,
        profile?.exam_date,
        weightageData,
        profile?.hours_per_day || 4,
        prerequisites
      );
      console.log('[Step2] Plan result. totalDays:', planResult.totalDays, 'plan entries:', planResult.plan?.length);
      if (!planResult.plan || planResult.plan.length === 0) throw new Error('Planner agent returned empty plan');

      // 3. Save chapter_mastery rows
      console.log('[Step2] Building chapter_mastery rows...');
      const masteryRows = [];
      for (const [subject, chapters] of Object.entries(heatmap)) {
        for (const [chapter, level] of Object.entries(chapters)) {
          masteryRows.push({
            student_id: user.id,
            subject,
            chapter,
            mastery_level: level,
            mastery_score: MASTERY_SCORES[level] ?? 10,
          });
        }
      }
      console.log('[Step2] Saving', masteryRows.length, 'chapter_mastery rows...');
      const { error: masteryError } = await supabase
        .from('chapter_mastery')
        .upsert(masteryRows, { onConflict: 'student_id,chapter' });
      if (masteryError) throw new Error('chapter_mastery save failed: ' + masteryError.message);
      console.log('[Step2] chapter_mastery saved OK');

      // 4. Save study_plan rows
      const planRows = (planResult.plan || []).map(item => ({
        student_id: user.id,
        day_number: item.day_number,
        scheduled_date: item.scheduled_date,
        chapter: item.chapter,
        subject: item.subject,
        class: item.class,
        reason: item.reason,
        estimated_hours: item.estimated_hours,
        type: item.type,
        priority_score: item.priority_score,
        status: 'pending',
      }));
      console.log('[Step2] Saving', planRows.length, 'study_plan rows...');
      const { error: planError } = await supabase
        .from('study_plan')
        .upsert(planRows, { onConflict: 'student_id,day_number' });
      if (planError) throw new Error('study_plan save failed: ' + planError.message);
      console.log('[Step2] study_plan saved OK');

      // 5. Mark diagnostic complete
      console.log('[Step2] Updating profile diagnostic_complete = true...');
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ diagnostic_complete: true })
        .eq('id', user.id);
      if (profileError) throw new Error('profiles update failed: ' + profileError.message);
      console.log('[Step2] Profile updated OK. Navigating to /onboarding/step3...');

      navigate('/onboarding/step3');
    } catch (err) {
      console.error('[Step2] Submit FAILED:', err.message, err);
      setError('Something went wrong: ' + err.message + '. Check browser console for details.');
      setSubmitting(false);
    }
  }

  // ── render ───────────────────────────────────────────────────────────────

  if (preparing) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="text-center">
          <Loader2 size={32} className="animate-spin text-brand-400 mx-auto mb-3" />
          <p className="text-sm font-sans text-ink-muted">Preparing your test...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">

      {/* ── Progress bar ── */}
      <div className="sticky top-0 z-10 bg-white border-b border-stone-150 px-6 py-3">
        <div className="max-w-lg mx-auto">
          <div className="flex justify-between items-center mb-2">
            <p className="text-xs font-sans text-ink-muted truncate max-w-[70%]">
              {currentQ.subject} &bull; {currentQ.chapter}
            </p>
            <p className="text-xs font-sans font-semibold text-ink shrink-0">
              Q {currentIdx + 1} of {TOTAL_Q}
            </p>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              data-testid="progress-bar"
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${progress}%`, backgroundColor: '#6C63FF' }}
            />
          </div>
        </div>
      </div>

      {/* ── Question + Options ── */}
      <div className="flex-1 flex justify-center px-6 pt-8 pb-28">
        <div className="w-full max-w-lg">

          {/* Question text */}
          <div className="mb-7">
            <p className="text-xs font-sans uppercase tracking-widest text-ink-muted mb-3">
              Question {currentIdx + 1}
            </p>
            <p
              data-testid="question-text"
              className="text-base font-sans font-medium text-ink leading-relaxed"
            >
              {currentQ.question}
            </p>
          </div>

          {/* Option cards */}
          <div className="space-y-3" data-testid="options-container">
            {OPTION_LABELS.map((label, i) => {
              const optText = currentQ.options[i];
              const isSelected = selectedOption === label;
              return (
                <button
                  key={label}
                  data-testid={`option-${label}`}
                  onClick={() => handleSelect(label)}
                  className={`w-full text-left flex items-center gap-4 px-4 py-3.5 rounded-xl border-2 transition-all ${
                    isSelected
                      ? 'bg-purple-50'
                      : 'bg-white border-stone-150 hover:border-gray-300'
                  }`}
                  style={isSelected ? { borderColor: '#6C63FF' } : {}}
                >
                  {/* Letter badge */}
                  <span
                    className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-sans font-bold transition-all"
                    style={
                      isSelected
                        ? { backgroundColor: '#6C63FF', color: '#fff' }
                        : { backgroundColor: '#F3F1ED', color: '#6B6661' }
                    }
                  >
                    {label}
                  </span>
                  {/* Option text */}
                  <span
                    className={`text-sm font-sans leading-relaxed ${
                      isSelected ? 'text-ink font-medium' : 'text-ink'
                    }`}
                  >
                    {optText}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Skipped indicator */}
          {skipped && (
            <p className="text-xs font-sans text-ink-muted mt-4 text-center">
              This question will be marked as skipped
            </p>
          )}
        </div>
      </div>

      {/* ── Bottom nav bar ── */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-stone-150 px-6 py-4">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-4">
          <button
            data-testid="skip-btn"
            onClick={handleSkip}
            className="text-sm font-sans text-ink-muted hover:text-ink transition-colors"
          >
            Skip this question
          </button>
          <button
            data-testid="next-btn"
            onClick={handleNext}
            disabled={!canNext}
            className="rounded-full px-6 py-2.5 text-sm font-sans font-medium text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: canNext ? '#6C63FF' : undefined }}
          >
            {isLast ? 'Submit Test →' : 'Next →'}
          </button>
        </div>
      </div>

      {/* ── Error snackbar ── */}
      {error && (
        <div
          data-testid="submit-error"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-white border border-red-200 text-red-700 text-sm font-sans px-5 py-3 rounded-full shadow-lg"
          style={{ whiteSpace: 'nowrap' }}
        >
          <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
          {error}
          <button
            onClick={() => setError('')}
            className="ml-2 text-xs underline text-red-600 hover:text-red-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Submitting overlay ── */}
      {submitting && (
        <div
          data-testid="submitting-overlay"
          className="fixed inset-0 bg-white/96 backdrop-blur-sm z-50 flex items-center justify-center"
        >
          <div className="text-center px-8">
            <Loader2
              size={44}
              className="animate-spin mx-auto mb-6"
              style={{ color: '#6C63FF' }}
            />
            <p
              data-testid="loading-message"
              className="text-lg font-sans font-medium text-ink"
            >
              {LOADING_MSGS[loadingMsgIdx]}
            </p>
            <p className="text-sm font-sans text-ink-muted mt-2">
              This takes about 15–20 seconds
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
