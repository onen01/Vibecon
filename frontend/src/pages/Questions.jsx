import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { runQuestionGenerator } from '@/lib/agents/questionGenerator';
import { runAdaptiveEngine } from '@/lib/agents/adaptiveEngine';
import { Loader2, Check, X } from 'lucide-react';

// ── localStorage keys ──────────────────────────────────────────────────────

const LS_CHAPTER   = 'qs_chapter';
const LS_QUESTIONS = 'qs_questions';
const LS_ANSWERS   = 'qs_answers';    // submitted answers array
const LS_IDX       = 'qs_current_idx';
const LS_SELECTED  = 'qs_selected';   // selected option on current question
const LS_SUBMITTED = 'qs_is_submitted'; // whether current Q was already submitted

function clearSession() {
  [LS_CHAPTER, LS_QUESTIONS, LS_ANSWERS, LS_IDX, LS_SELECTED, LS_SUBMITTED]
    .forEach(k => localStorage.removeItem(k));
}

const LABELS = ['A', 'B', 'C', 'D'];

function optionText(q, label) {
  return q[`option${label}`];
}

// ── Deterministic mastery scoring (5/5=90, 4/5=80 … 0/5=10) ──────────────

const SCORE_TO_MASTERY = {
  5: { level: 'strong',   score: 90 },
  4: { level: 'strong',   score: 80 },
  3: { level: 'moderate', score: 65 },
  2: { level: 'weak',     score: 40 },
  1: { level: 'weak',     score: 25 },
  0: { level: 'gap',      score: 10 },
};

function getMastery(correctCount) {
  return SCORE_TO_MASTERY[correctCount] ?? SCORE_TO_MASTERY[0];
}

export default function Questions() {
  const { user }   = useAuth();
  const location   = useLocation();
  const navigate   = useNavigate();
  const { chapter, subject, masteryLevel, mode, taskId } = location.state || {};

  const [questions,      setQuestions]      = useState([]);
  const [currentIdx,     setCurrentIdx]     = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [submitted,      setSubmitted]      = useState(false);
  const [sessionAnswers, setSessionAnswers] = useState([]);
  const [phase,          setPhase]          = useState('generating');
  const [error,          setError]          = useState('');

  // ── Init ─────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user || !chapter) return;

    async function init() {
      // 1. Try restoring from localStorage (same chapter as current)
      const savedChapter = localStorage.getItem(LS_CHAPTER);

      if (savedChapter === chapter) {
        const rawQs      = localStorage.getItem(LS_QUESTIONS);
        const rawAnswers = localStorage.getItem(LS_ANSWERS);
        const rawIdx     = localStorage.getItem(LS_IDX);
        const rawSel     = localStorage.getItem(LS_SELECTED);
        const rawSub     = localStorage.getItem(LS_SUBMITTED);

        if (rawQs) {
          const restoredQs      = JSON.parse(rawQs);
          const restoredAnswers = JSON.parse(rawAnswers || '[]');
          const restoredIdx     = parseInt(rawIdx || '0', 10);
          const restoredSel     = rawSel || null;
          const restoredSub     = rawSub === 'true';

          setQuestions(restoredQs);
          setSessionAnswers(restoredAnswers);
          setCurrentIdx(restoredIdx);
          setSelectedOption(restoredSel);
          setSubmitted(restoredSub);
          setPhase('quiz');

          console.log('[Questions] Restored from localStorage. Q:', restoredIdx + 1, 'answered:', restoredAnswers.length);
          return;
        }
      }

      // 2. Generate fresh questions
      console.log('[Questions] Generating fresh questions for:', chapter);
      try {
        const result = await runQuestionGenerator(chapter, subject, masteryLevel);
        const qs = result.questions || [];

        setQuestions(qs);
        setPhase('quiz');

        localStorage.setItem(LS_CHAPTER,   chapter);
        localStorage.setItem(LS_QUESTIONS, JSON.stringify(qs));
        localStorage.setItem(LS_ANSWERS,   JSON.stringify([]));
        localStorage.setItem(LS_IDX,       '0');

        console.log('[Questions] Generated', qs.length, 'questions, saved to localStorage');
      } catch (err) {
        setError('Failed to generate questions: ' + err.message);
        setPhase('quiz');
      }
    }

    init();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived ───────────────────────────────────────────────────────────────

  const currentQ = questions[currentIdx];
  const isLast   = currentIdx === questions.length - 1;
  const progress = questions.length > 0 ? ((currentIdx + 1) / questions.length) * 100 : 0;

  // ── Handlers ──────────────────────────────────────────────────────────────

  function handleSelect(label) {
    setSelectedOption(label);
    localStorage.setItem(LS_SELECTED, label);
    localStorage.setItem(LS_IDX, String(currentIdx));
  }

  function handleSubmit() {
    const answer = {
      questionId:     currentQ.id,
      question:       currentQ.question,
      selectedAnswer: selectedOption,
      correctAnswer:  currentQ.correctAnswer,
      isCorrect:      selectedOption === currentQ.correctAnswer,
      concept:        currentQ.concept,
      explanation:    currentQ.explanation,
    };
    const newAnswers = [...sessionAnswers, answer];
    setSessionAnswers(newAnswers);
    setSubmitted(true);

    // Persist — both answers array and submitted flag
    localStorage.setItem(LS_ANSWERS,   JSON.stringify(newAnswers));
    localStorage.setItem(LS_SUBMITTED, 'true');
  }

  function handleNext() {
    if (isLast) {
      finishSession([...sessionAnswers]);
    } else {
      const nextIdx = currentIdx + 1;
      setCurrentIdx(nextIdx);
      setSelectedOption(null);
      setSubmitted(false);

      localStorage.setItem(LS_IDX,       String(nextIdx));
      localStorage.setItem(LS_SELECTED,  '');
      localStorage.setItem(LS_SUBMITTED, 'false');
    }
  }

  // ── Finish session ────────────────────────────────────────────────────────

  async function finishSession(allAnswers) {
    setPhase('finishing');
    try {
      const score        = allAnswers.filter(a => a.isCorrect).length;
      const today        = new Date().toISOString().split('T')[0];

      // Deterministic mastery — never AI-decided
      const mastery      = getMastery(score);
      const newMasteryLevel = mastery.level;
      const newMasteryScore = mastery.score;

      // 1. Adaptive engine (coaching feedback only — concepts, encouragement)
      console.log('[Questions] Calling adaptive engine. score:', score);
      const adaptiveResult = await runAdaptiveEngine(
        chapter, subject, allAnswers, { masteryLevel, mode }
      );
      console.log('[Questions] Adaptive result:', JSON.stringify(adaptiveResult));

      // 2. Always INSERT a new daily_sessions row — multiple tests = multiple rows
      await supabase.from('daily_sessions').insert({
        student_id:            user.id,
        chapter,
        subject,
        score,
        questions_data:        JSON.stringify(allAnswers),
        adaptive_decision:     adaptiveResult.decision,
        specific_struggle:     adaptiveResult.specificStruggle,
        tomorrow_chapter:      adaptiveResult.tomorrowFocus,
        encouragement_message: adaptiveResult.encouragementMessage,
        session_date:          today,
      });

      // 3. Upsert chapter_mastery — deterministic scoring, one row per chapter
      const { data: existing } = await supabase
        .from('chapter_mastery')
        .select('attempts')
        .eq('student_id', user.id)
        .eq('chapter', chapter)
        .single();

      await supabase
        .from('chapter_mastery')
        .upsert({
          student_id:    user.id,
          chapter,
          subject,
          mastery_level: newMasteryLevel,
          mastery_score: newMasteryScore,
          attempts:      (existing?.attempts || 0) + 1,
          last_studied:  today,
        }, { onConflict: 'student_id,chapter' });

      // 4. Mark study_plan completed
      if (taskId) {
        await supabase
          .from('study_plan')
          .update({ status: 'completed' })
          .eq('id', taskId);
      }

      // 5. Clear localStorage
      clearSession();
      console.log('[Questions] Session saved. mastery:', newMasteryLevel, '/', newMasteryScore);

      // 6. Navigate to result — pass mastery so Result can trigger roadmap regen
      navigate('/result', {
        state: {
          chapter,
          subject,
          score,
          totalQuestions:       questions.length,
          masteryLevel:         newMasteryLevel,
          masteryScore:         newMasteryScore,
          specificStruggle:     adaptiveResult.specificStruggle,
          strongConcepts:       adaptiveResult.strongConcepts || [],
          weakConcepts:         adaptiveResult.weakConcepts || [],
          decision:             adaptiveResult.decision,
          tomorrowFocus:        adaptiveResult.tomorrowFocus,
          tomorrowReason:       adaptiveResult.tomorrowReason,
          encouragementMessage: adaptiveResult.encouragementMessage,
        },
        replace: true,
      });
    } catch (err) {
      console.error('[Questions] Finish session failed:', err.message);
      setError('Error saving session: ' + err.message);
      setPhase('quiz');
    }
  }

  // ── Loading: generating ───────────────────────────────────────────────────

  if (phase === 'generating') {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
        <Loader2 size={36} className="animate-spin text-brand-400 mb-4" />
        <p className="text-base font-sans font-medium text-ink">Generating your questions...</p>
        <p className="text-sm font-sans text-ink-muted mt-1">{chapter}</p>
      </div>
    );
  }

  // ── Loading: finishing ────────────────────────────────────────────────────

  if (phase === 'finishing') {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
        <Loader2 size={36} className="animate-spin text-brand-400 mb-4" />
        <p className="text-base font-sans font-medium text-ink">Analysing your performance...</p>
        <p className="text-sm font-sans text-ink-muted mt-1">Building tomorrow's plan</p>
      </div>
    );
  }

  // ── Error ─────────────────────────────────────────────────────────────────

  if (error) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center px-6 text-center">
        <p className="text-sm font-sans text-red-600 mb-4">{error}</p>
        <button
          onClick={() => navigate('/today')}
          className="px-6 py-3 rounded-full text-white text-sm font-sans font-medium"
          style={{ backgroundColor: '#C85A32' }}
        >
          Back to Today
        </button>
      </div>
    );
  }

  if (!currentQ) return null;

  const isCorrect = submitted && selectedOption === currentQ.correctAnswer;

  // ── Quiz render ───────────────────────────────────────────────────────────

  return (
    <div className="max-w-lg mx-auto px-5 py-6 pb-16">

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-sans font-semibold text-ink truncate max-w-[65%]">
          {chapter}
        </p>
        <p
          data-testid="question-counter"
          className="text-xs font-sans font-semibold text-ink-muted shrink-0"
        >
          Q{currentIdx + 1} of {questions.length}
        </p>
      </div>

      {/* ── Progress bar ── */}
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mb-6">
        <div
          data-testid="progress-bar"
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${progress}%`, backgroundColor: '#C85A32' }}
        />
      </div>

      {/* ── Question text ── */}
      <p
        data-testid="question-text"
        className="text-base font-sans font-medium text-ink leading-relaxed mb-5"
      >
        {currentQ.question}
      </p>

      {/* ── Option cards ── */}
      <div className="space-y-2.5 mb-5" data-testid="options-container">
        {LABELS.map((label) => {
          const text         = optionText(currentQ, label);
          const isSelected   = selectedOption === label;
          const isCorrectOpt = currentQ.correctAnswer === label;

          let border     = '#EAE6E1';
          let bg         = '#FFFFFF';
          let opacity    = 1;
          let badgeBg    = '#F3F1ED';
          let badgeColor = '#6B6661';

          if (!submitted) {
            if (isSelected) {
              border = '#C85A32'; bg = '#FDF9F7';
              badgeBg = '#C85A32'; badgeColor = '#fff';
            }
          } else {
            if (isCorrectOpt) {
              border = '#22C55E'; bg = '#F0FDF4';
              badgeBg = '#22C55E'; badgeColor = '#fff';
            } else if (isSelected) {
              border = '#EF4444'; bg = '#FEF2F2';
              badgeBg = '#EF4444'; badgeColor = '#fff';
            } else {
              opacity = 0.45;
            }
          }

          return (
            <button
              key={label}
              data-testid={`option-${label}`}
              onClick={() => !submitted && handleSelect(label)}
              disabled={submitted}
              className="w-full text-left flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 transition-all"
              style={{ borderColor: border, backgroundColor: bg, opacity }}
            >
              <span
                className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-sans font-bold transition-all"
                style={{ backgroundColor: badgeBg, color: badgeColor }}
              >
                {label}
              </span>
              <span className="flex-1 text-sm font-sans leading-relaxed text-ink">
                {text}
              </span>
              {submitted && isCorrectOpt && <Check size={16} className="shrink-0 text-green-600" />}
              {submitted && isSelected && !isCorrectOpt && <X size={16} className="shrink-0 text-red-500" />}
            </button>
          );
        })}
      </div>

      {/* ── Submit button ── */}
      {!submitted && selectedOption && (
        <button
          data-testid="submit-btn"
          onClick={handleSubmit}
          className="w-full py-4 rounded-2xl text-white font-sans font-semibold text-sm"
          style={{ backgroundColor: '#C85A32' }}
        >
          Submit Answer →
        </button>
      )}

      {/* ── Feedback + Next ── */}
      {submitted && (
        <div className="space-y-3">
          <div
            data-testid="feedback-box"
            className={`rounded-xl p-4 border ${
              isCorrect ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
            }`}
          >
            <p className={`text-sm font-sans font-semibold mb-1 ${isCorrect ? 'text-green-700' : 'text-red-700'}`}>
              {isCorrect ? '✓ Correct!' : `✗ Incorrect — Correct answer: ${currentQ.correctAnswer}`}
            </p>
            <p className="text-sm font-sans text-ink leading-relaxed">
              {currentQ.explanation}
            </p>
          </div>

          <button
            data-testid="next-btn"
            onClick={handleNext}
            className="w-full py-4 rounded-2xl text-white font-sans font-semibold text-sm"
            style={{ backgroundColor: '#C85A32' }}
          >
            {isLast ? 'See Results →' : 'Next Question →'}
          </button>
        </div>
      )}
    </div>
  );
}
