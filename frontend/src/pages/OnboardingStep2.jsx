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

const LS_QUESTIONS = 'diagnostic_questions';
const LS_ANSWERS   = 'diagnostic_answers';
const LS_INDEX     = 'diagnostic_current_index';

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

  const [questions, setQuestions]       = useState([]);
  const [currentIdx, setCurrentIdx]     = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [skipped, setSkipped]           = useState(false);
  const [answerMap, setAnswerMap]       = useState({});  // { chapter: 'A'|'B'|'C'|'D'|null }
  const [profile, setProfile]           = useState(null);
  const [preparing, setPreparing]       = useState(true);
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState('');

  // ── Init: check diagnostic_complete, restore or generate questions ────────

  useEffect(() => {
    if (!user) return;

    async function init() {
      // 1. Fetch profile — check if diagnostic already done
      const { data: profileData } = await supabase
        .from('profiles')
        .select('exam_date, hours_per_day, diagnostic_complete')
        .eq('id', user.id)
        .single();

      setProfile(profileData);

      if (profileData?.diagnostic_complete) {
        console.log('[Step2] Diagnostic already complete — redirecting to /today');
        navigate('/today');
        return;
      }

      // 2. Restore questions from localStorage, or generate fresh
      const savedQs      = localStorage.getItem(LS_QUESTIONS);
      const savedAnswers = localStorage.getItem(LS_ANSWERS);
      const savedIdx     = localStorage.getItem(LS_INDEX);

      let qs;
      if (savedQs) {
        qs = JSON.parse(savedQs);
        console.log('[Step2] Restored', qs.length, 'questions from localStorage');
      } else {
        const wData = await loadData('weightage');
        qs = buildQuestions(wData);
        localStorage.setItem(LS_QUESTIONS, JSON.stringify(qs));
        console.log('[Step2] Generated fresh questions, saved to localStorage');
      }

      setQuestions(qs);

      if (savedAnswers) {
        const map = JSON.parse(savedAnswers);
        setAnswerMap(map);
        console.log('[Step2] Restored', Object.keys(map).length, 'saved answers');
      }

      if (savedIdx !== null) {
        setCurrentIdx(parseInt(savedIdx, 10));
      }

      setPreparing(false);
    }

    init();
  }, [user, navigate]);

  // ── Sync selectedOption/skipped when question changes ────────────────────

  useEffect(() => {
    if (questions.length === 0) return;
    const chapter = questions[currentIdx]?.chapter;
    if (!chapter) return;

    if (chapter in answerMap) {
      const saved = answerMap[chapter];
      setSelectedOption(saved);        // null means skipped, string means selected
      setSkipped(saved === null);
    } else {
      setSelectedOption(null);
      setSkipped(false);
    }
  }, [currentIdx, questions]); // intentionally omit answerMap to avoid re-running on every keystroke

  // ── Derived ───────────────────────────────────────────────────────────────

  const currentQ = questions[currentIdx];
  const isLast   = currentIdx === TOTAL_Q - 1;
  const canNext  = selectedOption !== null || skipped;
  const progress = ((currentIdx + 1) / TOTAL_Q) * 100;

  // ── Handlers ──────────────────────────────────────────────────────────────

  function handleSelect(label) {
    setSelectedOption(label);
    setSkipped(false);

    // Persist answer immediately
    const newMap = { ...answerMap, [currentQ.chapter]: label };
    setAnswerMap(newMap);
    localStorage.setItem(LS_ANSWERS, JSON.stringify(newMap));
    localStorage.setItem(LS_INDEX, String(currentIdx));
  }

  function handleSkip() {
    setSkipped(true);
    setSelectedOption(null);

    // Persist skip immediately (null = skipped)
    const newMap = { ...answerMap, [currentQ.chapter]: null };
    setAnswerMap(newMap);
    localStorage.setItem(LS_ANSWERS, JSON.stringify(newMap));
    localStorage.setItem(LS_INDEX, String(currentIdx));
  }

  function handleNext() {
    if (isLast) {
      submitTest();
    } else {
      const nextIdx = currentIdx + 1;
      setCurrentIdx(nextIdx);
      localStorage.setItem(LS_INDEX, String(nextIdx));
    }
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  async function submitTest() {
    setSubmitting(true);
    setError('');

    try {
      // Read source of truth from localStorage
      const savedAnswers = JSON.parse(localStorage.getItem(LS_ANSWERS) || '{}');
      const savedQs      = JSON.parse(localStorage.getItem(LS_QUESTIONS) || '[]');

      // Build finalAnswers from questions + answerMap
      const finalAnswers = savedQs.map(q => ({
        chapter: q.chapter,
        subject: q.subject,
        selectedAnswer: savedAnswers[q.chapter] ?? null,
        correct:
          savedAnswers[q.chapter] !== undefined &&
          savedAnswers[q.chapter] !== null &&
          savedAnswers[q.chapter] === q.correctAnswer,
        difficulty: q.difficulty,
      }));

      console.log('[Step2] Submit started.', finalAnswers.length, 'answers');

      const [weightageData, prerequisites, syllabusData] = await Promise.all([
        loadData('weightage'),
        loadData('prerequisites'),
        loadData('syllabus'),
      ]);

      // Build chapter → class lookup from syllabus.json
      const chapterClassMap = {};
      for (const [subject, classes] of Object.entries(syllabusData)) {
        for (const [cls, chapters] of Object.entries(classes)) {
          const classNum = cls === 'Class 11' ? '11' : '12';
          for (const chapter of chapters) {
            chapterClassMap[chapter] = classNum;
          }
        }
      }

      // 1. Diagnostic agent
      console.log('[Step2] Calling diagnostic agent...');
      const diagnosticResult = await runDiagnosticAgent(finalAnswers);
      console.log('[Step2] Diagnostic result:', JSON.stringify(diagnosticResult));
      const { heatmap } = diagnosticResult;
      if (!heatmap) throw new Error('Diagnostic agent returned no heatmap');

      // 2. Save chapter_mastery
      const masteryRows = [];
      for (const [subject, chapters] of Object.entries(heatmap)) {
        for (const [chapter, level] of Object.entries(chapters)) {
          masteryRows.push({
            student_id:   user.id,
            subject,
            chapter,
            class:        chapterClassMap[chapter] || '11',
            mastery_level: level,
            mastery_score: MASTERY_SCORES[level] ?? 10,
          });
        }
      }
      console.log('[Step2] Saving', masteryRows.length, 'chapter_mastery rows...');
      await supabase.from('chapter_mastery').delete().eq('student_id', user.id);
      const { error: masteryError } = await supabase.from('chapter_mastery').insert(masteryRows);
      if (masteryError) throw new Error('chapter_mastery insert failed: ' + masteryError.message);
      console.log('[Step2] chapter_mastery saved OK');

      // 3. Planner agent
      console.log('[Step2] Calling planner agent...');
      const planResult = await runPlannerAgent(
        heatmap,
        profile?.exam_date,
        weightageData,
        profile?.hours_per_day || 4,
        prerequisites
      );
      console.log('[Step2] Plan days:', planResult.plan?.length);
      if (!planResult.plan || planResult.plan.length === 0) throw new Error('Planner returned empty plan');

      // 4. Save study_plan
      const planRows = planResult.plan.map(item => ({
        student_id:     user.id,
        day_number:     item.day_number,
        scheduled_date: item.scheduled_date,
        chapter:        item.chapter,
        subject:        item.subject,
        class:          item.class,
        reason:         item.reason,
        estimated_hours: item.estimated_hours,
        type:           item.type,
        priority_score: item.priority_score,
        status:         'pending',
      }));
      console.log('[Step2] Saving', planRows.length, 'study_plan rows...');
      await supabase.from('study_plan').delete().eq('student_id', user.id);
      for (let i = 0; i < planRows.length; i += 50) {
        const { error: planError } = await supabase.from('study_plan').insert(planRows.slice(i, i + 50));
        if (planError) throw new Error('study_plan insert failed: ' + planError.message);
      }
      console.log('[Step2] study_plan saved OK');

      // 5. Mark diagnostic complete
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ diagnostic_complete: true })
        .eq('id', user.id);
      if (profileError) console.warn('[Step2] profiles update warning:', profileError.message);

      // 6. Clear localStorage — only after all saves succeed
      localStorage.removeItem(LS_QUESTIONS);
      localStorage.removeItem(LS_ANSWERS);
      localStorage.removeItem(LS_INDEX);
      console.log('[Step2] localStorage cleared. Navigating to /onboarding/step3');

      navigate('/onboarding/step3');
    } catch (err) {
      console.error('[Step2] Submit FAILED:', err.message, err);
      setError(err.message);
      setSubmitting(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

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

          {skipped && (
            <p className="text-xs font-sans text-ink-muted mt-4 text-center">
              This question will be marked as skipped
            </p>
          )}
        </div>
      </div>

      {/* ── Bottom nav ── */}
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

      {/* ── Error banner (top of screen so it can't be missed) ── */}
      {error && (
        <div
          data-testid="submit-error"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-sm w-full mx-4 flex items-start gap-3 bg-white border border-red-200 text-red-700 text-sm font-sans px-5 py-4 rounded-2xl shadow-xl"
        >
          <span className="w-2 h-2 rounded-full bg-red-500 shrink-0 mt-1" />
          <span className="flex-1 leading-relaxed">{error}</span>
          <button
            onClick={() => setError('')}
            className="shrink-0 text-xs underline text-red-600 hover:text-red-800"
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
              Building your personalised plan...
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
