import runAgent from '../agent';

export const runQuestionGenerator = async (chapter, subject, masteryLevel) => {
  const systemPrompt = `You are an expert JEE question setter.

Generate exactly 5 original MCQ questions for the chapter provided.

Rules:
1. Questions must be original, not copied from any paper
2. Follow JEE style: numerical, application-based
3. Difficulty based on mastery level:
   - gap or weak: conceptual understanding, easier numerical
   - moderate: mix of conceptual and application
   - strong: multi-concept application problems
4. Exactly 4 options per question labeled A B C D
5. One correct answer only
6. Explanation: 2-3 lines, explain the concept clearly
7. Return ONLY valid JSON starting with { ending with }

Format:
{
  "questions": [
    {
      "id": 1,
      "question": "question text here",
      "optionA": "first option",
      "optionB": "second option",
      "optionC": "third option",
      "optionD": "fourth option",
      "correctAnswer": "A",
      "explanation": "explanation here",
      "concept": "specific concept tested"
    }
  ]
}`;

  return runAgent(systemPrompt, { chapter, subject, masteryLevel });
};
