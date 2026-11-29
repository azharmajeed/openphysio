import { all, redFlags } from "./data.ts";
import type { Note, RedFlagData, Source } from "./types.ts";

export type Hit = {
  id: string;
  topic: string;
  snippet: string;
  grade: Note["grade"];
  sourceIds: string[];
  sources: Source[];
  score: number;
};

const sourceById = new Map(all.sources.map((s) => [s.id, s]));
export const getSource = (id: string) => sourceById.get(id);

/** Every coaching note, drafts included (the coach cites them with their sources). */
export const loadNotes = (): Note[] => all.notes;

/** Red-flag symptom patterns, negation words and stop reply. */
export const loadRedFlags = (): RedFlagData => redFlags;

const tokens = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** BM25 over topic (counted 3x) plus body. ponytail: no stemming; add if recall is poor. */
export function searchNotes(notes: Note[], q: string, limit = 5): Hit[] {
  const terms = [...new Set(tokens(q))];
  if (!terms.length) return [];
  const docs = notes.map((n) => {
    const t = [...tokens(n.topic), ...tokens(n.topic), ...tokens(n.topic), ...tokens(n.body)];
    const tf = new Map<string, number>();
    for (const w of t) tf.set(w, (tf.get(w) ?? 0) + 1);
    return { n, tf, len: t.length };
  });
  const avg = docs.reduce((a, d) => a + d.len, 0) / (docs.length || 1);
  const k1 = 1.5;
  const b = 0.75;
  return docs
    .map((d) => {
      let score = 0;
      for (const w of terms) {
        const f = d.tf.get(w);
        if (!f) continue;
        const df = docs.filter((x) => x.tf.has(w)).length;
        const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
        score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avg));
      }
      return { n: d.n, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, c) => c.score - a.score)
    .slice(0, limit)
    .map(({ n, score }) => ({
      id: n.id,
      topic: n.topic,
      snippet: n.body.length > 220 ? `${n.body.slice(0, 220).replace(/\s+\S*$/, "")}...` : n.body,
      grade: n.grade,
      sourceIds: n.sourceIds,
      sources: n.sourceIds.map((id) => getSource(id)).filter((s): s is Source => !!s),
      score: Math.round(score * 1000) / 1000,
    }));
}
