import runAgent from '../agent';
import { loadData } from '../dataLoader';

/**
 * Regenerates the ENTIRE pending roadmap from scratch after mastery data
 * has been updated. This is the core adaptive engine of AdaptIQ.
 *
 * Never touches completed chapters. Starts scheduling from TOMORROW
 * (or a later date if the student needs a break).
 *
 * @param {object} opts
 * @param {Array}  opts.masteryRows       - ALL chapter_mastery rows for student
 * @param {Array}  opts.completedChapters - chapter names already completed
 * @param {string} opts.examDate          - ISO date string
 * @param {number} opts.hoursPerDay       - hours student studies per day
 * @param {string} [opts.userConstraint]  - optional free text ("I need 3 days break")
 * @param {string} [opts.startFromDate]   - override start date (e.g. after a break)
 */
export const runAdaptivePlannerAgent = async ({
  masteryRows,
  pendingPlanChapters = [],   // chapters in study_plan pending — fills gaps not in mastery
  completedChapters = [],
  examDate,
  hoursPerDay = 2,
  userConstraint = null,
  startFromDate = null,
}) => {
  const today    = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const startDate = startFromDate || tomorrow.toISOString().split('T')[0];

  const exam     = new Date(examDate);
  const daysLeft = Math.ceil((exam - new Date()) / (1000 * 60 * 60 * 24));

  const [weightageData, prerequisites] = await Promise.all([
    loadData('weightage'),
    loadData('prerequisites'),
  ]);

  // Build a mastery lookup keyed by chapter name
  const masteryMap = {};
  for (const r of masteryRows) masteryMap[r.chapter] = r;

  // Merge mastery rows + pending plan rows — capture all chapters to schedule
  const allChapterNames = new Set([
    ...masteryRows.map(r => r.chapter),
    ...pendingPlanChapters.map(r => r.chapter),
  ]);

  const chaptersToStudy = [];
  for (const chapterName of allChapterNames) {
    if (completedChapters.includes(chapterName)) continue;

    const masteryRow = masteryMap[chapterName];
    // Skip only if genuinely mastered (strong + score ≥ 80)
    if (masteryRow?.mastery_level === 'strong' && (masteryRow?.mastery_score || 0) >= 80) continue;

    // Fall back to pending plan row for subject/class if not in mastery
    const planRow    = pendingPlanChapters.find(r => r.chapter === chapterName);
    const subject    = masteryRow?.subject || planRow?.subject || '';
    const classVal   = masteryRow?.class   || planRow?.class   || '';
    const chapterData = weightageData[subject]?.[chapterName] || {};

    chaptersToStudy.push({
      chapter:       chapterName,
      subject,
      class:         classVal,
      mastery:       masteryRow?.mastery_level || 'gap',
      mastery_score: masteryRow?.mastery_score || 0,
      difficulty:    chapterData.difficulty || 'medium',
      weightage:     chapterData.weightage || 'medium',
    });
  }

  // Only prereqs for chapters we are scheduling
  const relevantPrereqs = {};
  for (const { chapter } of chaptersToStudy) {
    if (prerequisites[chapter]) relevantPrereqs[chapter] = prerequisites[chapter];
  }

  const systemPrompt = `You are a JEE study strategist performing a full roadmap regeneration.

Today: ${today}. Exam: ${examDate} (${daysLeft} days away).
Student studies ${hoursPerDay} hours per day.
START DATE: ${startDate} — never schedule anything before this date.
${userConstraint ? `\nStudent situation: "${userConstraint}"` : ''}

IMPORTANT: Only schedule the chapters listed below.
Completed and mastered chapters are NOT listed — do not include them.

PRIORITY ORDER:
1. Lower mastery_score first (gap chapters before weak before moderate)
2. Higher weightage chapters (very_high > high > medium > low)
3. Prerequisites before dependent chapters

SCHEDULING RULES:
- Never schedule anything before ${startDate}
- Never put 3 consecutive days from the same subject
- Respect prerequisites strictly
- Generate AT MOST 45 days of plan
- Each day ≤ ${hoursPerDay} hours total

Days per chapter:
- gap + hard/medium: 2-3 days
- gap + easy OR weak: 1-2 days
- moderate: 1 day

Return ONLY valid JSON starting with { ending with }:
{
  "plan": [
    {
      "day_number": 1,
      "scheduled_date": "YYYY-MM-DD",
      "chapter": "exact chapter name",
      "subject": "Physics|Chemistry|Maths",
      "class": "11",
      "reason": "one sentence why this chapter is prioritised now",
      "estimated_hours": 2,
      "type": "new_chapter|revision",
      "priority_score": 9
    }
  ],
  "summary": "2-3 sentence description of key changes from the previous plan (what moved up in priority and why)"
}`;

  return runAgent(systemPrompt, {
    chaptersToStudy,
    completedChapters,
    startDate,
    examDate,
    today,
    hoursPerDay,
    prerequisites: relevantPrereqs,
    userConstraint,
  });
};
