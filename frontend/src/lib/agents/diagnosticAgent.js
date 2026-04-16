import runAgent from '@/lib/agent';

/**
 * diagnosticAgent
 * Analyses a student's answers on the 20-question diagnostic test.
 * Returns chapter-level mastery scores and weak area summary.
 *
 * @param {object} input
 * @param {Array}  input.answers       - [{chapter, subject, correct: boolean}]
 * @param {string} input.examDate      - ISO date string
 * @param {number} input.hoursPerDay   - Daily study hours
 * @returns {Promise<object>} { chapterMastery: {...}, weakSubjects: [...], summary: string }
 */
export async function diagnosticAgent(input) {
  // Prompt to be filled in next step
  const systemPrompt = ``;
  return runAgent(systemPrompt, input);
}
