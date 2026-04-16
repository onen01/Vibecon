/**
 * runAgent — base utility for all AdaptIQ AI calls.
 * Proxies through /api/ai/proxy (FastAPI backend) to avoid browser CORS restrictions.
 *
 * @param {string} systemPrompt  - The system instructions for Claude
 * @param {string|object} userInput - The user message (string or object → JSON stringified)
 * @returns {Promise<object>} Parsed JSON from Claude's reply
 */
const runAgent = async (systemPrompt, userInput) => {
  const response = await fetch('/api/ai/proxy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      system_prompt: systemPrompt,
      user_message:
        typeof userInput === 'string' ? userInput : JSON.stringify(userInput),
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({ detail: response.status }));
    const detail = errData.detail || response.status;
    throw new Error(detail);
  }

  const data = await response.json();
  const text = data.text;

  // Try to parse as JSON directly; fall back to extracting first {...} block
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}') + 1;
    if (start === -1) throw new Error('No JSON in agent response: ' + text.slice(0, 200));
    return JSON.parse(text.slice(start, end));
  }
};

export default runAgent;
