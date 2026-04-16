import runAgent from '../agent';

/**
 * Regenerates ONLY the pending portion of the study plan based on the
 * student's life situation and current mastery data.
 * Completed/skipped rows are never touched.
 *
 * @param {object} opts
 * @param {string}   opts.userMessage      - original message from the student
 * @param {string}   opts.planChange       - human-readable description from planChatAgent
 * @param {string}   opts.action           - pause | skip_chapters | reorder | lighten | focus_subject | custom
 * @param {number}   opts.pauseDays        - days to pause (for pause action)
 * @param {string[]} opts.skipChapters     - chapters to exclude (for skip action)
 * @param {string}   opts.focusSubject     - subject to prioritise (for focus_subject)
 * @param {Array}    opts.pendingChapters  - [{chapter, subject, class, mastery_score, mastery_level}]
 * @param {string}   opts.examDate         - ISO date
 * @param {number}   opts.hoursPerDay      - hours student studies per day
 */
export const runPlanRegeneratorAgent = async ({
  userMessage,
  planChange,
  action,
  pauseDays = 0,
  skipChapters = [],
  focusSubject = null,
  pendingChapters,
  examDate,
  hoursPerDay,
}) => {
  const today     = new Date().toISOString().split('T')[0];
  const startDate = (() => {
    if ((action === 'pause' || action === 'custom') && pauseDays > 0) {
      const d = new Date();
      d.setDate(d.getDate() + pauseDays);
      return d.toISOString().split('T')[0];
    }
    return today;
  })();

  const chaptersToSchedule = action === 'skip_chapters' && skipChapters.length
    ? pendingChapters.filter(c => !skipChapters.includes(c.chapter))
    : pendingChapters;

  const systemPrompt = `You are a JEE study plan regenerator.

Today: ${today}. Exam date: ${examDate}.
Student studies ${hoursPerDay || 2} hours per day.

The student's situation: "${userMessage}"
What to change: "${planChange}"
Action type: "${action}"
${action === 'pause' || action === 'custom' ? `Schedule should start from: ${startDate} (after break)` : ''}
${action === 'focus_subject' && focusSubject ? `Priority subject: ${focusSubject} — schedule this subject's chapters as early as possible` : ''}
${action === 'lighten' ? 'Student needs lighter sessions — reduce estimated_hours by half, spread chapters over more days' : ''}

You must reschedule ONLY the pending chapters listed below.
Completed chapters are NOT in this list — do not add them back.

SCHEDULING RULES:
- Start from: ${startDate}
- Never schedule the same subject 3 days in a row
- Lower mastery_score = higher priority (schedule earlier)
- Days needed per mastery level: gap=2 days, weak=1-2 days, moderate=1 day, strong=0.5 day
- Never exceed ${hoursPerDay || 2} hours per day total
- Max 60 days of plan
${action === 'lighten' ? '- Set estimated_hours to max 1.0 per session' : ''}
${action === 'focus_subject' && focusSubject ? `- Schedule all ${focusSubject} chapters in the first half of the plan` : ''}

Return ONLY valid JSON starting with { ending with }:
{
  "plan": [
    {
      "day_number": 1,
      "scheduled_date": "YYYY-MM-DD",
      "chapter": "exact chapter name from the list",
      "subject": "Physics|Chemistry|Maths",
      "class": "11",
      "reason": "one sentence why now",
      "estimated_hours": 2,
      "type": "new_chapter|revision",
      "priority_score": 8
    }
  ]
}`;

  return runAgent(systemPrompt, {
    pendingChapters: chaptersToSchedule,
    userMessage,
    action,
    pauseDays,
    startDate,
    focusSubject,
    examDate,
    today,
    hoursPerDay,
  });
};
