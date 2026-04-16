import runAgent from '@/lib/agent';

/**
 * questionGenerator
 * Generates 5 fresh MCQ practice questions for a given chapter.
 * Questions are JEE-style: single correct, 4 options.
 *
 * @param {object} input
 * @param {string} input.subject   - e.g. "Physics"
 * @param {string} input.chapter   - e.g. "Wave Optics"
 * @param {number} input.difficulty - 0 (easy) | 1 (medium) | 2 (hard)
 * @returns {Promise<object>} { questions: [{ question, options, answer, explanation }] }
 */
export async function questionGenerator(input) {
  // Prompt to be filled in next step
  const systemPrompt = ``;
  return runAgent(systemPrompt, input);
}
