export type ToolDef = { name: string; description: string; input_schema: Record<string, unknown> };
export type ToolCall = { id: string; name: string; input: Record<string, unknown> };
export type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };
export type Message = { role: "user" | "assistant"; content: string | Block[] };
export type ChatInput = {
  system?: string;
  messages: Message[];
  tools?: ToolDef[];
  /** Ledger label, e.g. "planner" or "chat". */
  feature?: string;
};
/** `warn`: monthly spend passed the warn threshold (phone shows a notice). */
export type ChatResult = { text: string; toolCalls: ToolCall[]; warn?: boolean };
export type ExtractInput = {
  system?: string;
  input: string;
  schema: Record<string, unknown>;
  feature?: string;
  /** Output token limit; the adapters' small default cuts a plan proposal off. */
  maxTokens?: number;
};

export interface AiProvider {
  chat(i: ChatInput): Promise<ChatResult>;
  extract(i: ExtractInput): Promise<Record<string, unknown>>;
}

/** Provider not usable (e.g. missing API key); routes map this to 503. */
export class AiUnavailableError extends Error {}

/** Monthly spend cap reached (our ledger, or OpenRouter's HTTP 402); routes map this to 429. */
export class AiCapError extends Error {
  readonly code = "cap_reached";
}

/** AI switched off, or no consent recorded for the provider; routes map this to 403. */
export class AiConsentError extends Error {
  readonly code = "consent_required";
}
