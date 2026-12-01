import { all } from "./data.ts";
import type { KnowledgeData, Scope } from "./types.ts";

/** Collections whose records carry a `scope`. */
export type ScopedType = {
  [K in keyof KnowledgeData]: KnowledgeData[K][number] extends { scope: Scope } ? K : never;
}[keyof KnowledgeData];

export type Selection<T> = { record: T; gap?: undefined } | { record: undefined; gap: string };

const KEYS = (s: Scope) => Object.keys(s).filter((k) => s[k as keyof Scope] !== undefined) as (keyof Scope)[];

/** A rehab stage is addressed by its own id as `stageId`. */
const scopeOf = (type: ScopedType, r: { id: string; scope: Scope }): Scope =>
  type === "rehabStages" ? { ...r.scope, stageId: r.id } : r.scope;

/**
 * The most specific record whose scope keys all equal the query's, else the general one (empty scope),
 * else undefined with the reason ("Knowledge missing"). Keys a record leaves out match anything; query keys a
 * record does not name are ignored. Equal specificity: lowest id, so the answer is stable. Pure.
 * `where` first narrows the records by their own non-scope fields (for example `{ metric: "rest-days" }` on
 * load limits or `{ kind: "priority" }` on session rules); each key must equal the record's value.
 */
export function select<K extends ScopedType>(
  type: K,
  scope: Scope,
  data: KnowledgeData = all,
  where: Partial<Record<string, unknown>> = {},
): Selection<KnowledgeData[K][number]> {
  const list = data[type] as unknown as { id: string; scope: Scope }[];
  let best: { id: string; scope: Scope } | undefined;
  let bestN = -1;
  for (const r of list) {
    if (!Object.entries(where).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v)) continue;
    const rs = scopeOf(type, r);
    const keys = KEYS(rs);
    if (!keys.every((k) => scope[k] === rs[k])) continue;
    if (keys.length > bestN || (keys.length === bestN && r.id < best!.id)) {
      best = r;
      bestN = keys.length;
    }
  }
  return best
    ? { record: best as KnowledgeData[K][number] }
    : { record: undefined, gap: `No ${type} record matches ${JSON.stringify(scope)}` };
}
