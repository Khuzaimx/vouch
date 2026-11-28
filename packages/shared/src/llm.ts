// OpenAI-compatible chat for Gemini or Groq, picked from the key in LLM_API_KEY:
//   AIza… / AQ.…  → Google Gemini   (generativelanguage.googleapis.com, OpenAI-compatible endpoint)
//   gsk_…         → Groq
// Claude keys keep using the Anthropic SDK in the worker and validator (ANTHROPIC_API_KEY).

export type CompatLlm = { provider: "gemini" | "groq"; model: string; baseUrl: string; apiKey: string };

const DEFAULTS = {
  gemini: { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.1-flash-lite" },
  groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
} as const;

export function compatLlm(): CompatLlm | null {
  const apiKey = (process.env.LLM_API_KEY || "").trim();
  if (!apiKey) return null;
  const provider = apiKey.startsWith("gsk_") ? "groq" : apiKey.startsWith("AIza") || apiKey.startsWith("AQ.") ? "gemini" : null;
  if (!provider) return null;
  // LLM_MODEL may hold a Claude model name for the Anthropic path; only use it when it fits this provider.
  const wanted = (process.env.LLM_MODEL || "").trim();
  const fits = provider === "gemini" ? /^gemini/i.test(wanted) : wanted !== "" && !/^claude/i.test(wanted) && !/^gemini/i.test(wanted);
  return {
    provider,
    apiKey,
    baseUrl: (process.env.LLM_BASE_URL || DEFAULTS[provider].baseUrl).replace(/\/$/, ""),
    model: fits ? wanted : DEFAULTS[provider].model,
  };
}

/** Sends one chat request that must answer with a JSON object; returns the parsed object or null. */
export async function compatChatJson(system: string, user: string, maxTokens = 1500): Promise<Record<string, unknown> | null> {
  const llm = compatLlm();
  if (!llm) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    try {
      const res = await fetch(`${llm.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${llm.apiKey}` },
        body: JSON.stringify({
          model: llm.model,
          max_tokens: maxTokens,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        console.warn(`[llm] ${llm.provider} ${llm.model} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        if (res.status === 429 || res.status >= 500) {
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        return null;
      }
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = data.choices?.[0]?.message?.content ?? "";
      const match = text.match(/\{[\s\S]*\}/);
      if (match) return JSON.parse(match[0]);
    } catch (err) {
      console.warn(`[llm] ${llm.provider} request failed:`, (err as Error).message);
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
