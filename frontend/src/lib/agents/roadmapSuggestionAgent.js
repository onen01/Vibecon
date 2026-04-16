import runAgent from '../agent';

/**
 * Looks at today's test performance + the upcoming study plan and returns
 * targeted suggestions (reschedule / add revision) — NOT a full plan rebuild.
 *
 * @param {object} opts
 * @param {string}   opts.chapter        - chapter just tested
 * @param {string}   opts.subject        - subject
 * @param {number}   opts.score          - correct answers
 * @param {number}   opts.totalQuestions - total questions
 * @param {string[]} opts.weakConcepts   - concepts still weak
 * @param {string}   opts.examDate       - ISO date string
 * @param {Array}    opts.upcomingPlan   - next 14 rows from study_plan (pending)
 */
export const runRoadmapSuggestionAgent = async ({
  chapter,
  subject,
  score,
  totalQuestions,
  weakConcepts,
  examDate,
  upcomingPlan,
}) => {
  const today = new Date().toISOString().split('T')[0];
  const pct   = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  const systemPrompt = `You are AdaptIQ's roadmap optimizer for a JEE student.

Today is ${today}. Exam date: ${examDate}.

The student just completed a test on "${chapter}" (${subject}).
Score: ${score}/${totalQuestions} (${pct}%).
Weak concepts: ${weakConcepts?.join(', ') || 'none identified'}.

Below is the student's upcoming study plan (next 14 days).
Based on today's performance, decide if any changes are needed.

Rules:
- If score >= 80%: plan looks fine, suggest minor tweaks at most
- If score 40-79%: suggest 1 revision session for this chapter before related chapters
- If score < 40%: reschedule related chapters 2-3 days later AND add a revision session
- Never suggest more than 3 changes total
- Be specific about dates and chapter names
- Keep suggestion message warm and constructive (2-3 sentences max)
- If no changes are needed, set hasChanges to false and changes to []

Return ONLY valid JSON starting with { ending with }:
{
  "suggestion": "2-3 sentence human-readable explanation of what you're recommending and why",
  "hasChanges": true,
  "changes": [
    {
      "type": "reschedule",
      "chapter": "exact chapter name from the plan",
      "newDate": "YYYY-MM-DD",
      "reason": "one short reason"
    },
    {
      "type": "add_revision",
      "chapter": "${chapter}",
      "subject": "${subject}",
      "date": "YYYY-MM-DD",
      "reason": "one short reason"
    }
  ]
}`;

  return runAgent(systemPrompt, {
    chapter,
    subject,
    score,
    totalQuestions,
    pct,
    weakConcepts,
    examDate,
    today,
    upcomingPlan: upcomingPlan.slice(0, 14),
  });
};
