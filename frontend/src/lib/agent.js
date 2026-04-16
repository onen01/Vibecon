/**
 * runAgent — base utility for all AdaptIQ AI calls.
 * Calls the Anthropic Messages API and returns parsed JSON from the response.
 *
 * @param {string} systemPrompt  - The system instructions for Claude
 * @param {string|object} userInput - The user message (string or object → JSON stringified)
 * @returns {Promise<object>} Parsed JSON from Claude's reply
 */
const runAgent = async (systemPrompt, userInput) => {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': import.meta.env.VITE_ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content:
            typeof userInput === 'string' ? userInput : JSON.stringify(userInput),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error('Agent call failed: ' + response.status);
  }

  const data = await response.json();
  const text = data.content[0].text;

  // Try to parse as JSON directly; fall back to extracting first {...} block
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}') + 1;
    if (start === -1) throw new Error('No JSON in agent response');
    return JSON.parse(text.slice(start, end));
  }
};

export default runAgent;
