import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { assertCanCall, record, usage } from "./ledger.ts";
import {
  AiCapError,
  AiUnavailableError,
  type AiProvider,
  type Message,
  type ToolCall,
} from "./types.ts";

const URL = "https://openrouter.ai/api/v1/chat/completions";

type Oa = Record<string, unknown>;

/** Our Anthropic-shaped messages to OpenAI chat format. */
export function toOpenAi(system: string | undefined, messages: Message[]): Oa[] {
  const out: Oa[] = system ? [{ role: "system", content: system }] : [];
  for (const m of messages) {
    if (typeof m.content === "string") {
      out.push({ role: m.role, content: m.content });
      continue;
    }
    const text = m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const calls = m.content.flatMap((b) =>
      b.type === "tool_use"
        ? [
            {
              id: b.id,
              type: "function",
              function: { name: b.name, arguments: JSON.stringify(b.input) },
            },
          ]
        : [],
    );
    if (text || calls.length)
      out.push({
        role: m.role,
        content: text || null,
        ...(calls.length ? { tool_calls: calls } : {}),
      });
    for (const b of m.content)
      if (b.type === "tool_result")
        out.push({ role: "tool", tool_call_id: b.tool_use_id, content: b.content });
  }
  return out;
}

export function openrouterProvider(opts: {
  apiKey: string;
  model: string;
  db: BetterSQLite3Database;
  /** `.env` OPENROUTER_MONTHLY_CAP_USD: only used until the phone has synced a cap setting. */
  firstRunCapUsd?: number;
  fetch?: typeof fetch;
  now?: () => number;
  maxTokens?: number;
}): AiProvider {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? Date.now;
  async function call(feature: string, body: Oa) {
    if (!opts.apiKey) throw new AiUnavailableError("OPENROUTER_API_KEY is not set on the server");
    await assertCanCall(opts.db, "openrouter", now(), opts.firstRunCapUsd);
    const res = await f(URL, {
      method: "POST",
      headers: { authorization: `Bearer ${opts.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: opts.maxTokens ?? 1024,
        usage: { include: true },
        provider: { require_parameters: true },
        ...body,
      }),
    });
    // 402: the per-key limit set at openrouter.ai is spent; same refusal as our own cap.
    if (res.status === 402) throw new AiCapError("OpenRouter key limit reached (HTTP 402)");
    if (!res.ok)
      throw new Error(`OpenRouter API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json = (await res.json()) as {
      model?: string;
      choices: { message: { content?: string | null; tool_calls?: Oa[] } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
    };
    await record(
      opts.db,
      {
        feature,
        provider: "openrouter",
        model: json.model ?? opts.model,
        tokensIn: json.usage?.prompt_tokens ?? 0,
        tokensOut: json.usage?.completion_tokens ?? 0,
        costUsd: json.usage?.cost ?? 0,
      },
      now(),
    );
    const { warn } = await usage(opts.db, now(), opts.firstRunCapUsd);
    return { msg: json.choices[0]!.message, warn };
  }
  return {
    async chat({ system, messages, tools, feature }) {
      const { msg, warn } = await call(feature ?? "chat", {
        messages: toOpenAi(system, messages),
        ...(tools?.length
          ? {
              tools: tools.map((t) => ({
                type: "function",
                function: { name: t.name, description: t.description, parameters: t.input_schema },
              })),
            }
          : {}),
      });
      const toolCalls = (msg.tool_calls ?? []).map((c): ToolCall => {
        const fn = c.function as { name: string; arguments: string };
        return { id: c.id as string, name: fn.name, input: JSON.parse(fn.arguments || "{}") };
      });
      return { text: msg.content ?? "", toolCalls, ...(warn ? { warn } : {}) };
    },
    async extract({ system, input, schema, feature, maxTokens }) {
      const { msg } = await call(feature ?? "extract", {
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
        messages: toOpenAi(system, [{ role: "user", content: input }]),
        response_format: {
          type: "json_schema",
          json_schema: { name: "extract", strict: true, schema },
        },
      });
      const out = JSON.parse(msg.content ?? "") as Record<string, unknown>;
      // ponytail: required-keys check only (as the Anthropic adapter); the validator runs downstream.
      const required = Array.isArray(schema.required) ? (schema.required as string[]) : [];
      const missing = required.filter((k) => !(k in out));
      if (missing.length) throw new Error(`extract result missing keys: ${missing.join(", ")}`);
      return out;
    },
  };
}
