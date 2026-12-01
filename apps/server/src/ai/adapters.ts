import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { z } from "zod";
import { assertCanCall, record, usage } from "./ledger.ts";
import { toOpenAi } from "./openrouter.ts";
import {
  AiCapError,
  AiUnavailableError,
  type AiProvider,
  type ExtractInput,
  type Message,
  type ToolCall,
} from "./types.ts";

type Oa = Record<string, unknown>;
export type Prices = Record<string, number>;

export type AdapterOpts = {
  apiKey: string;
  model: string;
  /** Without a db there is no cap check or ledger row (used for the key test call only). */
  db?: BetterSQLite3Database;
  firstRunCapUsd?: number;
  /** USD per million tokens, keys `<model>:in` and `<model>:out`; the user edits these. */
  prices?: Prices;
  baseUrl?: string;
  fetch?: typeof fetch;
  now?: () => number;
  maxTokens?: number;
};

// ponytail: one flat fallback instead of a per-model price list (model ids drift); the user edits it per model.
// Conservative for hosted providers so a cap can never be bypassed by an unknown model; local endpoints are free.
const FALLBACK: Record<string, [number, number]> = { "openai-compatible": [0, 0] };
const HOSTED: [number, number] = [5, 15];

/** Cap check before a call, ledger row after it. Cost is provider-reported, else tokens x price. */
export function meter(o: AdapterOpts & { provider: string }) {
  const now = o.now ?? Date.now;
  return {
    before: async () => {
      if (o.db) await assertCanCall(o.db, o.provider, now(), o.firstRunCapUsd);
    },
    after: async (feature: string, tokensIn: number, tokensOut: number, reported?: number) => {
      if (!o.db) return false;
      const [pin, pout] = FALLBACK[o.provider] ?? HOSTED;
      const costUsd =
        typeof reported === "number"
          ? reported
          : (tokensIn * (o.prices?.[`${o.model}:in`] ?? pin) +
              tokensOut * (o.prices?.[`${o.model}:out`] ?? pout)) /
            1e6;
      await record(
        o.db,
        { feature, provider: o.provider, model: o.model, tokensIn, tokensOut, costUsd },
        now(),
      );
      return (await usage(o.db, now(), o.firstRunCapUsd)).warn;
    },
  };
}

/** Structured output is always checked here, whether the provider enforced the schema or not. */
export function checkExtract(schema: Record<string, unknown>, raw: unknown) {
  const required = Array.isArray(schema.required) ? (schema.required as string[]) : [];
  return z
    .record(z.string(), z.unknown())
    .refine((o) => required.every((k) => k in o), {
      message: `extract result missing keys: ${required.join(", ")}`,
    })
    .parse(raw);
}

export async function httpJson(
  f: typeof fetch,
  name: string,
  url: string,
  headers: Record<string, string>,
  body: Oa,
) {
  const res = await f(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (res.status === 402) throw new AiCapError(`${name} key limit reached (HTTP 402)`);
  if (!res.ok) throw new Error(`${name} API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as Oa;
}

const jsonPrompt = (system: string | undefined, schema: Oa) =>
  `${system ? `${system}\n\n` : ""}Reply with only a JSON object matching this JSON Schema:\n${JSON.stringify(schema)}`;

/** OpenAI itself (native json_schema) and any OpenAI-compatible base URL (JSON mode + check). */
export function openaiProvider(
  o: AdapterOpts & { kind: "openai" | "openai-compatible" },
): AiProvider {
  const f = o.fetch ?? fetch;
  const compat = o.kind === "openai-compatible";
  const name = compat ? "OpenAI-compatible" : "OpenAI";
  const url = compat
    ? `${(o.baseUrl ?? "").replace(/\/+$/, "")}/chat/completions`
    : "https://api.openai.com/v1/chat/completions";
  const m = meter({ ...o, provider: o.kind });
  async function call(feature: string, body: Oa) {
    if (!o.apiKey) throw new AiUnavailableError(`no ${name} key`);
    if (compat && !o.baseUrl)
      throw new AiUnavailableError("no base URL for the compatible endpoint");
    await m.before();
    const json = (await httpJson(
      f,
      name,
      url,
      { authorization: `Bearer ${o.apiKey}` },
      {
        model: o.model,
        [compat ? "max_tokens" : "max_completion_tokens"]: o.maxTokens ?? 1024,
        ...body,
      },
    )) as {
      choices: { message: { content?: string | null; tool_calls?: Oa[] } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
    };
    const warn = await m.after(
      feature,
      json.usage?.prompt_tokens ?? 0,
      json.usage?.completion_tokens ?? 0,
      json.usage?.cost,
    );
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
    async extract({ system, input, schema, feature, maxTokens }: ExtractInput) {
      const { msg } = await call(feature ?? "extract", {
        ...(maxTokens ? { [compat ? "max_tokens" : "max_completion_tokens"]: maxTokens } : {}),
        messages: toOpenAi(compat ? jsonPrompt(system, schema) : system, [
          { role: "user", content: input },
        ]),
        response_format: compat
          ? { type: "json_object" }
          : { type: "json_schema", json_schema: { name: "extract", strict: false, schema } },
      });
      return checkExtract(schema, JSON.parse(msg.content ?? ""));
    },
  };
}

/** Our Anthropic-shaped messages to Gemini `contents`. */
function toGemini(messages: Message[]): Oa[] {
  const names = new Map<string, string>();
  for (const m of messages)
    if (typeof m.content !== "string")
      for (const b of m.content) if (b.type === "tool_use") names.set(b.id, b.name);
  return messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts:
      typeof m.content === "string"
        ? [{ text: m.content }]
        : m.content.map((b) =>
            b.type === "text"
              ? { text: b.text }
              : b.type === "tool_use"
                ? { functionCall: { name: b.name, args: b.input } }
                : {
                    functionResponse: {
                      name: names.get(b.tool_use_id) ?? b.tool_use_id,
                      response: { content: b.content },
                    },
                  },
          ),
  }));
}

export function googleProvider(o: AdapterOpts): AiProvider {
  const f = o.fetch ?? fetch;
  const m = meter({ ...o, provider: "google" });
  async function call(feature: string, body: Oa, generationConfig: Oa = {}) {
    if (!o.apiKey) throw new AiUnavailableError("no Google key");
    await m.before();
    const json = (await httpJson(
      f,
      "Google",
      `https://generativelanguage.googleapis.com/v1beta/models/${o.model}:generateContent`,
      { "x-goog-api-key": o.apiKey },
      { ...body, generationConfig: { maxOutputTokens: o.maxTokens ?? 1024, ...generationConfig } },
    )) as {
      candidates?: { content?: { parts?: Oa[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const warn = await m.after(
      feature,
      json.usageMetadata?.promptTokenCount ?? 0,
      json.usageMetadata?.candidatesTokenCount ?? 0,
    );
    return { parts: json.candidates?.[0]?.content?.parts ?? [], warn };
  }
  const sys = (system?: string) =>
    system ? { systemInstruction: { parts: [{ text: system }] } } : {};
  const joined = (parts: Oa[]) =>
    parts.map((p) => (typeof p.text === "string" ? p.text : "")).join("");
  return {
    async chat({ system, messages, tools, feature }) {
      const { parts, warn } = await call(feature ?? "chat", {
        ...sys(system),
        contents: toGemini(messages),
        ...(tools?.length
          ? {
              tools: [
                {
                  functionDeclarations: tools.map((t) => ({
                    name: t.name,
                    description: t.description,
                    parametersJsonSchema: t.input_schema,
                  })),
                },
              ],
            }
          : {}),
      });
      const toolCalls = parts.flatMap((p, i): ToolCall[] => {
        const c = p.functionCall as { name: string; args?: Oa } | undefined;
        return c ? [{ id: `${c.name}_${i}`, name: c.name, input: c.args ?? {} }] : [];
      });
      return { text: joined(parts), toolCalls, ...(warn ? { warn } : {}) };
    },
    async extract({ system, input, schema, feature, maxTokens }) {
      const { parts } = await call(
        feature ?? "extract",
        { ...sys(system), contents: toGemini([{ role: "user", content: input }]) },
        {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          ...(maxTokens ? { maxOutputTokens: maxTokens } : {}),
        },
      );
      return checkExtract(schema, JSON.parse(joined(parts)));
    },
  };
}
