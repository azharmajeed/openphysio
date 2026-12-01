import { checkExtract, httpJson, meter, type AdapterOpts } from "./adapters.ts";
import { AiUnavailableError, type AiProvider, type Block, type ToolCall } from "./types.ts";

const URL = "https://api.anthropic.com/v1/messages";

export function anthropicProvider(o: AdapterOpts): AiProvider {
  const f = o.fetch ?? fetch;
  const m = meter({ ...o, provider: "anthropic" });
  async function call(feature: string, body: Record<string, unknown>): Promise<Block[]> {
    if (!o.apiKey) throw new AiUnavailableError("ANTHROPIC_API_KEY is not set on the server");
    await m.before();
    const json = (await httpJson(
      f,
      "Anthropic",
      URL,
      { "x-api-key": o.apiKey, "anthropic-version": "2023-06-01" },
      { model: o.model, max_tokens: o.maxTokens ?? 1024, ...body },
    )) as unknown as {
      content: Block[];
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    await m.after(feature, json.usage?.input_tokens ?? 0, json.usage?.output_tokens ?? 0);
    return json.content;
  }
  return {
    async chat({ system, messages, tools, feature }) {
      const content = await call(feature ?? "chat", {
        system,
        messages,
        ...(tools?.length ? { tools } : {}),
      });
      const text = content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      const toolCalls = content.flatMap((b): ToolCall[] =>
        b.type === "tool_use" ? [{ id: b.id, name: b.name, input: b.input }] : [],
      );
      return { text, toolCalls };
    },
    async extract({ system, input, schema, feature, maxTokens }) {
      const content = await call(feature ?? "extract", {
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
        system,
        messages: [{ role: "user", content: input }],
        tools: [
          { name: "extract", description: "Return the extracted data.", input_schema: schema },
        ],
        tool_choice: { type: "tool", name: "extract" },
      });
      const out = content.find((b) => b.type === "tool_use" && b.name === "extract");
      if (out?.type !== "tool_use") throw new Error("model returned no extract tool call");
      return checkExtract(schema, out.input);
    },
  };
}
