import runAgent from '../agent';
import { loadData } from '../dataLoader';

export const runDiagnosticAgent = async (answers) => {
  const weightageData = await loadData('weightage');

  const systemPrompt = `You are an expert JEE diagnostic evaluator.

You will receive student answers to 20 diagnostic questions.
Each answer has: chapter, subject, selectedAnswer (or null if skipped).
Compare with correct answers from the weightage data provided.

Classify each chapter as exactly one of:
- "gap": wrong answer or skipped
- "weak": answered but only partially correct concepts shown
- "moderate": correct answer on a medium question
- "strong": correct answer on a hard question

Rules:
1. Be strict. If unsure between gap and weak, choose gap.
2. Every chapter in input must appear in output.
3. Return ONLY valid JSON starting with { and ending with }
4. No text before or after the JSON.

Return this exact format:
{
  "heatmap": {
    "Physics": { "Chapter Name": "gap" },
    "Chemistry": { "Chapter Name": "weak" },
    "Maths": { "Chapter Name": "strong" }
  },
  "subjectScores": {
    "Physics": 43,
    "Chemistry": 28,
    "Maths": 61
  }
}`;

  return runAgent(systemPrompt, { answers, weightageData });
};
