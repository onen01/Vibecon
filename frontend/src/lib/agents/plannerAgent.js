import runAgent from '../agent';

export const runPlannerAgent = async (heatmap, examDate, weightageData, hoursPerDay, prerequisites) => {
  const today = new Date().toISOString().split('T')[0];
  const exam = new Date(examDate);
  const daysLeft = Math.ceil((exam - new Date()) / (1000 * 60 * 60 * 24));

  const systemPrompt = `You are the world's best JEE study strategist.

Today is ${today}. Exam is in ${daysLeft} days on ${examDate}.

Create an optimal day-by-day study plan.

Priority rules (apply in order):
1. Never schedule a chapter before its prerequisites are mastered
2. If exam under 90 days: skip "low" weightage gap chapters entirely
3. Priority score = weightage_points x gap_severity x urgency
   weightage_points: very_high=4, high=3, medium=2, low=1
   gap_severity: gap=3, weak=2, moderate=1, strong=0
4. Never schedule 3 consecutive chapters from same subject
5. Student studies ${hoursPerDay} hours per day

Days needed per chapter:
- gap + hard difficulty: 3 days
- gap + medium difficulty: 2 days
- gap + easy difficulty: 1 day
- weak: 1-2 days
- moderate: 1 day
- strong: skip (mastered)

Return ONLY valid JSON starting with { and ending with }

Format:
{
  "plan": [
    {
      "day_number": 1,
      "scheduled_date": "YYYY-MM-DD",
      "chapter": "exact chapter name",
      "subject": "Physics",
      "class": "11",
      "reason": "why this chapter today in one sentence",
      "estimated_hours": 2.5,
      "type": "new_chapter",
      "priority_score": 9
    }
  ],
  "totalDays": 45,
  "chaptersSkipped": ["chapter name"],
  "skipReason": "reason if any skipped"
}`;

  return runAgent(systemPrompt, { heatmap, weightageData, prerequisites });
};
