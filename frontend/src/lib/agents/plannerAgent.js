import runAgent from '../agent';

export const runPlannerAgent = async (heatmap, examDate, weightageData, hoursPerDay, prerequisites) => {
  const today = new Date().toISOString().split('T')[0];
  const exam = new Date(examDate);
  const daysLeft = Math.ceil((exam - new Date()) / (1000 * 60 * 60 * 24));

  // Build a slim chapter list — only gap and weak chapters
  const chaptersToStudy = [];
  for (const [subject, chapters] of Object.entries(heatmap)) {
    for (const [chapter, masteryLevel] of Object.entries(chapters)) {
      if (masteryLevel === 'strong') continue; // skip mastered chapters
      const chapterData = weightageData[subject]?.[chapter] || {};
      chaptersToStudy.push({
        chapter,
        subject,
        mastery: masteryLevel,
        difficulty: chapterData.difficulty || 'medium',
        weightage: chapterData.weightage || 'medium',
      });
    }
  }

  // Only include prerequisites for chapters we're actually studying
  const relevantPrereqs = {};
  for (const { chapter } of chaptersToStudy) {
    if (prerequisites[chapter]) relevantPrereqs[chapter] = prerequisites[chapter];
  }

  const systemPrompt = `You are a JEE study strategist.

Today is ${today}. Exam is in ${daysLeft} days on ${examDate}.
Student studies ${hoursPerDay} hours per day.

Create a day-by-day study plan covering the chapters below.

IMPORTANT CONSTRAINTS:
- Generate AT MOST 30 days of plan
- Focus ONLY on "gap" chapters first, then "weak" chapters
- Never schedule a chapter before its prerequisites are done
- Never put 3 consecutive days from same subject

Days needed per chapter:
- gap + hard: 3 days
- gap + medium: 2 days  
- gap + easy or weak: 1 day
- moderate: 1 day

Return ONLY valid JSON starting with { ending with }:
{
  "plan": [
    {
      "day_number": 1,
      "scheduled_date": "YYYY-MM-DD",
      "chapter": "chapter name",
      "subject": "Physics",
      "class": "11",
      "reason": "one sentence why",
      "estimated_hours": 2.5,
      "type": "new_chapter",
      "priority_score": 9
    }
  ],
  "totalDays": 20,
  "chaptersSkipped": [],
  "skipReason": ""
}`;

  return runAgent(systemPrompt, {
    chaptersToStudy,
    examDate,
    today,
    hoursPerDay,
    prerequisites: relevantPrereqs,
  });
};
