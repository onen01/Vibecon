import runAgent from '../agent';

export const runDiagnosticAgent = async (answers) => {
  // answers already contain correct:true/false + difficulty — no need to send full weightageData

  const systemPrompt = `You are an expert JEE diagnostic evaluator.

Classify each chapter's mastery level based on the student's answer.

Classification rules (apply in order):
1. selectedAnswer is null (skipped) → "gap"
2. correct is false → "gap"
3. correct is true, difficulty "easy" → "moderate"
4. correct is true, difficulty "medium" → "moderate"
5. correct is true, difficulty "hard" → "strong"

subjectScores: percentage of questions answered correctly per subject (0–100).

Return ONLY valid JSON starting with { and ending with }:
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

  return runAgent(systemPrompt, { answers });
};
