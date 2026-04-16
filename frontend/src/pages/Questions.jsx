import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { runQuestionGenerator } from '@/lib/agents/questionGenerator';
import { runAdaptiveEngine } from '@/lib/agents/adaptiveEngine';
import { Loader2, Check, X } from 'lucide-react';

const LABELS = ['A', 'B', 'C', 'D'];

function optionText(q, label) {
  return q[`option${label}`];
}

// ── component ──────────────────────────────────────────────────────────────

export default function Questions() {
  const { user }    = useAuth();
  const location    = useLocation();
  const navigate    = useNavigate();
  const { chapter, subject, masteryLevel, mode, taskId } = location.state || {};

  const [questions,      setQuestions]      = useState([]);
  const [currentIdx,     setCurrentIdx]     = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [submitted,      setSubmitted]      = useState(false);
  const [sessionAnswers, setSessionAnswers] = useState([]);
  const [phase,          setPhase]          = useState('generating'); // 'generating' | 'quiz' | 'finishing'
  const [error,          setError]          = useState('');

  // ── Generate questions on mount ───────────────────────────────────────────

  useEffect(() => {
    if (!chapter) return;
    runQuestionGenerator(chapter, subject, masteryLevel)
      .then(result => {
        setQuestions(result.questions || []);
        setPhase('quiz');
      })
      .catch(err => {
        setError('Failed to generate questions: ' + err.message);
        setPhase('quiz');
      });
  }, []);

  // ── Derived ───────────────────────────────────────────────────────────────

  const currentQ  = questions[currentIdx];
  const isLast    = currentIdx === questions.length - 1;
  const progress  = questions.length > 0 ? ((currentIdx + 1) / questions.length) * 100 : 0;

  // ── Handlers ──────────────────────────────────────────────────────────────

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

    // If last question, finishing will be triggered on "See Results" click
    // (not immediately, so student can read the feedback)
  }

  function handleNext() {
    if (isLast) {
      // Trigger finish after student reads last feedback
      finishSession([...sessionAnswers]);
    } else {
      setCurrentIdx(i => i + 1);
      setSelectedOption(null);
      setSubmitted(false);
    }
  }

  async function finishSession(allAnswers) {
    setPhase('finishing');
    try {
      const score = allAnswers.filter(a => a.isCorrect).length;

      // 1. Adaptive engine
      console.log('[Questions] Calling adaptive engine. score:', score);
      const adaptiveResult = await runAdaptiveEngine(
        chapter, subject, allAnswers, { masteryLevel, mode }
      );
      console.log('[Questions] Adaptive result:', JSON.stringify(adaptiveResult));

      const today = new Date().toISOString().split('T')[0];

      // 2. Save daily_sessions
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

      // 3. Update chapter_mastery
      await supabase
        .from('chapter_mastery')
        .update({
          mastery_level: adaptiveResult.masteryUpdate,
          mastery_score: adaptiveResult.masteryScore,
        })
        .eq('student_id', user.id)
        .eq('chapter', chapter);

      // 4. Update study_plan status = completed
      if (taskId) {
        await supabase
          .from('study_plan')
          .update({ status: 'completed' })
          .eq('id', taskId);
      }

      // 5. Navigate to result
      navigate('/result', {
        state: {
          score,
          totalQuestions:      questions.length,
          masteryUpdate:       adaptiveResult.masteryUpdate,
          specificStruggle:    adaptiveResult.specificStruggle,
          strongConcepts:      adaptiveResult.strongConcepts || [],
          weakConcepts:        adaptiveResult.weakConcepts || [],
          decision:            adaptiveResult.decision,
          tomorrowFocus:       adaptiveResult.tomorrowFocus,
          tomorrowReason:      adaptiveResult.tomorrowReason,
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
        <p className="text-sm font-sans text-danger mb-4">{error}</p>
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
        {LABELS.map((label, i) => {
          const text       = optionText(currentQ, label);
          const isSelected = selectedOption === label;
          const isCorrectOpt = currentQ.correctAnswer === label;

          // Style logic
          let border = '#EAE6E1';
          let bg     = '#FFFFFF';
          let opacity = 1;
          let badgeBg = '#F3F1ED';
          let badgeColor = '#6B6661';

          if (!submitted) {
            if (isSelected) { border = '#C85A32'; bg = '#FDF9F7'; badgeBg = '#C85A32'; badgeColor = '#fff'; }
          } else {
            if (isCorrectOpt) {
              border = '#22C55E'; bg = '#F0FDF4'; badgeBg = '#22C55E'; badgeColor = '#fff';
            } else if (isSelected) {
              border = '#EF4444'; bg = '#FEF2F2'; badgeBg = '#EF4444'; badgeColor = '#fff';
            } else {
              opacity = 0.45;
            }
          }

          return (
            <button
              key={label}
              data-testid={`option-${label}`}
              onClick={() => !submitted && setSelectedOption(label)}
              disabled={submitted}
              className="w-full text-left flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 transition-all"
              style={{ borderColor: border, backgroundColor: bg, opacity }}
            >
              {/* Letter badge */}
              <span
                className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-sans font-bold transition-all"
                style={{ backgroundColor: badgeBg, color: badgeColor }}
              >
                {label}
              </span>

              {/* Option text */}
              <span className="flex-1 text-sm font-sans leading-relaxed text-ink">
                {text}
              </span>

              {/* Indicator icon after submit */}
              {submitted && isCorrectOpt && (
                <Check size={16} className="shrink-0 text-green-600" />
              )}
              {submitted && isSelected && !isCorrectOpt && (
                <X size={16} className="shrink-0 text-red-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* ── Submit button (before submit) ── */}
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

      {/* ── Feedback + Next (after submit) ── */}
      {submitted && (
        <div className="space-y-3">
          {/* Feedback box */}
          <div
            data-testid="feedback-box"
            className={`rounded-xl p-4 border ${
              isCorrect
                ? 'bg-green-50 border-green-200'
                : 'bg-red-50 border-red-200'
            }`}
          >
            <p
              className={`text-sm font-sans font-semibold mb-1 ${
                isCorrect ? 'text-green-700' : 'text-red-700'
              }`}
            >
              {isCorrect
                ? '✓ Correct!'
                : `✗ Incorrect — Correct answer: ${currentQ.correctAnswer}`}
            </p>
            <p className="text-sm font-sans text-ink leading-relaxed">
              {currentQ.explanation}
            </p>
          </div>

          {/* Next / See Results */}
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
