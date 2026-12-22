import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

// Workers AI through the "founda" AI Gateway, by the AI binding (wrangler.jsonc).
// The gateway keeps usage numbers only: logging of conversation text is
// switched off there, and caching is off so no member ever gets another
// member's answer.

/** Fast chat model with a 131k-token context. Change here to switch models. */
export const AGENT_MODEL = "@cf/zai-org/glm-4.7-flash";
const GATEWAY_ID = "founda";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

type AiBinding = {
  run(model: string, input: Record<string, unknown>, options?: Record<string, unknown>): Promise<unknown>;
};

export class AiUnavailable extends Error {
  constructor(message = "The AI Founder Agent is unavailable right now. Try again in a minute.") {
    super(message);
    this.name = "AiUnavailable";
  }
}

async function binding(): Promise<AiBinding> {
  let env: unknown;
  try {
    ({ env } = await getCloudflareContext({ async: true }));
  } catch (e) {
    // Local development: wrangler couldn't open its connection to Cloudflare.
    console.error("[agent] Cloudflare bindings unavailable", e);
    throw new AiUnavailable();
  }
  const ai = (env as { AI?: AiBinding }).AI;
  if (!ai) throw new AiUnavailable("Workers AI is not configured: add the AI binding in wrangler.jsonc.");
  return ai;
}

/**
 * Streams the answer as plain text chunks. The model replies in OpenAI-style
 * server-sent events (`data: {choices:[{delta:{content}}]}`); this keeps only
 * the answer text and drops everything else.
 */
export async function streamChat(messages: ChatMessage[], opts: { maxTokens?: number; signal?: AbortSignal } = {}) {
  const ai = await binding();
  let raw: unknown;
  try {
    raw = await ai.run(
      AGENT_MODEL,
      {
        messages,
        stream: true,
        max_completion_tokens: opts.maxTokens ?? 1200,
        temperature: 0.4,
        // Answer directly; the reasoning pass roughly doubles the wait.
        chat_template_kwargs: { enable_thinking: false },
      },
      { gateway: { id: GATEWAY_ID, skipCache: true } },
    );
  } catch (e) {
    console.error("[agent] Workers AI request failed", e);
    throw new AiUnavailable();
  }
  if (!(raw instanceof ReadableStream)) throw new AiUnavailable();

  const reader = (raw as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  return new ReadableStream<string>({
    async pull(controller) {
      while (true) {
        if (opts.signal?.aborted) {
          await reader.cancel().catch(() => {});
          controller.close();
          return;
        }
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        let emitted = false;
        for (const line of lines) {
          const text = parseEvent(line);
          if (text) {
            controller.enqueue(text);
            emitted = true;
          }
        }
        if (emitted) return;
      }
    },
    async cancel() {
      await reader.cancel().catch(() => {});
    },
  });
}

function parseEvent(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const data = trimmed.slice(5).trim();
  if (!data || data === "[DONE]") return null;
  try {
    const json = JSON.parse(data) as {
      response?: string;
      choices?: { delta?: { content?: string | null } }[];
    };
    return json.choices?.[0]?.delta?.content || json.response || null;
  } catch {
    return null;
  }
}
