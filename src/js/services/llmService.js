/**
 * Optional External LLM Adapter for Roami.
 * Reads API configuration strictly from environment variables (never hardcoded).
 * RoamMind & Roami work 100% offline without this key configured.
 *
 * Supported env vars (when bundled with Vite/Node or injected at runtime):
 *  - VITE_LLM_API_KEY / ROAMMIND_LLM_API_KEY (or window.__ROAMMIND_LLM_CONFIG__.apiKey)
 *  - VITE_LLM_API_URL (default: OpenAI-compatible chat completions endpoint)
 *  - VITE_LLM_MODEL   (default: gpt-4o-mini)
 */

function readEnv(key) {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      return import.meta.env[key];
    }
  } catch {
    // ignore
  }
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      return process.env[key];
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && window.__ROAMMIND_LLM_CONFIG__ && window.__ROAMMIND_LLM_CONFIG__[key]) {
      return window.__ROAMMIND_LLM_CONFIG__[key];
    }
  } catch {
    // ignore
  }
  return '';
}

function getConfig() {
  const apiKey =
    readEnv('VITE_LLM_API_KEY') ||
    readEnv('ROAMMIND_LLM_API_KEY') ||
    readEnv('apiKey');
  const apiUrl =
    readEnv('VITE_LLM_API_URL') ||
    readEnv('ROAMMIND_LLM_API_URL') ||
    readEnv('apiUrl') ||
    'https://api.openai.com/v1/chat/completions';
  const model =
    readEnv('VITE_LLM_MODEL') ||
    readEnv('ROAMMIND_LLM_MODEL') ||
    readEnv('model') ||
    'gpt-4o-mini';

  return { apiKey, apiUrl, model };
}

export function isLLMConfigured() {
  return Boolean(getConfig().apiKey);
}

/**
 * Send a prompt + conversation history to an OpenAI-compatible LLM endpoint.
 * Returns null if no API key is set or if the request fails, so callers can
 * transparently fall back to the local offline intent engine.
 */
export async function askLLM({ message, systemPrompt = '', history = [], context = null }) {
  const { apiKey, apiUrl, model } = getConfig();
  if (!apiKey) return null;

  const messages = [];
  if (systemPrompt) {
    const contextBlock = context ? `\n\nTrip Context JSON:\n${JSON.stringify(context)}` : '';
    messages.push({ role: 'system', content: `${systemPrompt}${contextBlock}` });
  }

  history.slice(-8).forEach((entry) => {
    if (entry && entry.role && entry.text) {
      messages.push({
        role: entry.role === 'user' ? 'user' : 'assistant',
        content: String(entry.text)
      });
    }
  });

  messages.push({ role: 'user', content: String(message) });

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.5,
        max_tokens: 450
      })
    });

    if (!res.ok) return null;
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    return reply || null;
  } catch {
    return null;
  }
}
