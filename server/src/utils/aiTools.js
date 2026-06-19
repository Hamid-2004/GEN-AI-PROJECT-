/**
 * Known AI-assistant tools and the domains/keywords used to detect them.
 * Used by the academic-integrity monitoring layer to flag a `browser-activity`
 * event as an AI tool usage violation.
 */
export const AI_TOOLS = [
  { tool: 'ChatGPT', patterns: ['chat.openai.com', 'chatgpt.com', 'openai.com'] },
  { tool: 'Gemini', patterns: ['gemini.google.com', 'bard.google.com'] },
  { tool: 'Claude', patterns: ['claude.ai', 'anthropic.com'] },
  { tool: 'Copilot', patterns: ['copilot.microsoft.com', 'github.com/copilot', 'githubcopilot.com'] },
  { tool: 'Perplexity', patterns: ['perplexity.ai'] },
  { tool: 'DeepSeek', patterns: ['deepseek.com', 'chat.deepseek.com'] },
];

/**
 * Inspect a URL/title and return the matched AI tool descriptor, or null.
 * @param {string} url
 * @param {string} [title]
 * @returns {{tool:string, website:string}|null}
 */
export function detectAiTool(url = '', title = '') {
  const haystack = `${url} ${title}`.toLowerCase();
  for (const entry of AI_TOOLS) {
    const match = entry.patterns.find((p) => haystack.includes(p));
    if (match) {
      return { tool: entry.tool, website: match };
    }
  }
  return null;
}

export default detectAiTool;
