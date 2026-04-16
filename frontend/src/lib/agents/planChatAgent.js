import runAgent from '@/lib/agent';

/**
 * planChatAgent
 * Handles natural language requests that affect the study plan.
 * e.g. "I need a 3-day break", "I'm really struggling with Integrals"
 *
 * @param {object} input
 * @param {string} input.userMessage    - Raw message from the student
 * @param {Array}  input.remainingPlan  - Upcoming plan items
 * @param {object} input.chapterMastery - Current mastery scores
 * @param {string} input.examDate       - ISO date string
 * @returns {Promise<object>} { updatedPlan: [...], reply: string, changesMade: string[] }
 */
export async function planChatAgent(input) {
  // Prompt to be filled in next step
  const systemPrompt = ``;
  return runAgent(systemPrompt, input);
}
