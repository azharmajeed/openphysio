import { detectRedFlag, RED_FLAG_REPLY } from "@openphysio/knowledge";

// The pure half of the mic sheet (pattern 4.1): transcript in, outcome out. No React, so it is unit-tested.

export type Fields = Record<string, unknown>;
/** What a parser or the extract hook returns: the fields it heard and the ones it was unsure of. */
export interface Heard {
  fields: Fields;
  uncertain: string[];
}
/** The part of a zod object schema the sheet uses (structural, so mobile needs no zod dependency). */
export interface SchemaLike<T = Fields> {
  safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: readonly { path: readonly PropertyKey[] }[] } };
}
/** Plug-in point for S24's POST /api/ai/extract. Only ever called after the red-flag check. `null` means "not available": the phone parser answers. */
export type ExtractHook = (transcript: string) => Promise<(Heard & { redFlag?: boolean }) | null>;

export interface Interpreter<T = Fields> {
  schema: SchemaLike<T>;
  parse: (transcript: string) => Heard;
  extract?: ExtractHook;
}

export type Outcome<T = Fields> =
  | { kind: "stop"; reply: string }
  | { kind: "empty" }
  | { kind: "fields"; values: Partial<T>; uncertain: string[]; source: "phone" | "extract" };

/** Keeps only the fields the schema accepts, so a bad guess drops one field and never writes a bad value. */
export function clean<T>(schema: SchemaLike<T>, heard: Heard): { values: Partial<T>; uncertain: string[] } {
  const fields = { ...heard.fields };
  for (let guard = Object.keys(fields).length + 1; guard > 0; guard--) {
    const r = schema.safeParse(fields);
    if (r.success) {
      const values = r.data as Partial<T>;
      return { values, uncertain: heard.uncertain.filter((k) => k in (values as Fields)) };
    }
    const bad = new Set(r.error.issues.map((i) => String(i.path[0] ?? "")));
    const keys = Object.keys(fields).filter((k) => bad.has(k));
    for (const k of keys.length ? keys : Object.keys(fields)) delete fields[k];
  }
  return { values: {}, uncertain: [] };
}

/**
 * Red flags first (TP-005 8.1): the core check runs on the transcript before any parser or extract call, so a hit
 * never reaches a field. The check is injectable for tests only.
 */
export async function interpret<T>(transcript: string, cfg: Interpreter<T>, check: (t: string) => boolean = detectRedFlag): Promise<Outcome<T>> {
  if (check(transcript)) return { kind: "stop", reply: RED_FLAG_REPLY };
  let heard: Heard | null = null;
  let source: "phone" | "extract" = "phone";
  if (cfg.extract) {
    try {
      const r = await cfg.extract(transcript);
      if (r?.redFlag) return { kind: "stop", reply: RED_FLAG_REPLY };
      if (r) [heard, source] = [r, "extract"];
    } catch {
      /* unreachable or failed: fall back to the phone parser */
    }
  }
  const { values, uncertain } = clean(cfg.schema, heard ?? cfg.parse(transcript));
  return Object.keys(values).length ? { kind: "fields", values, uncertain, source: heard ? source : "phone" } : { kind: "empty" };
}
