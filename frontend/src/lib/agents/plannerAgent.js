import runAgent from '@/lib/agent';

/**
 * plannerAgent
 * Generates the initial personalised day-by-day study plan.
 * Considers exam date, chapter mastery, JEE weightage, and prerequisites.
 *
 * @param {object} input
 * @param {object} input.chapterMastery  - { chapterName: score (0–1) }
 * @param {string} input.examDate        - ISO date string
 * @param {number} input.hoursPerDay     - Daily study hours
 * @param {object} input.weightage       - Full weightage.json data
 * @param {object} input.prerequisites   - Full prerequisites.json data
 * @returns {Promise<object>} { plan: [{ day, date, subject, chapter, videoQuery }] }
 */
export async function plannerAgent(input) {
  // Prompt to be filled in next step
  const systemPrompt = ``;
  return runAgent(systemPrompt, input);
}
