// Pure red-flag check, run before any model call, on the server and on the phone. General guidance, not a diagnosis.
// Core cannot import knowledge, so the caller passes the ScreeningItem records, NegationList words and window.

/** The part of a ScreeningItem this check reads (structural: matches the knowledge record). */
export interface RedFlagRecord {
  phrases?: { pattern: string; requires?: string }[];
}

/** True when a negation word sits in the same clause, up to `window` words before the match. */
function negated(negation: RegExp, window: number, text: string, index: number): boolean {
  const clause =
    text
      .slice(0, index)
      .split(/[.,;:!?]|\bbut\b|\bhowever\b/)
      .pop() ?? "";
  return negation.test(clause.trim().split(/\s+/).slice(-window).join(" "));
}

export function detectRedFlag(
  input: string,
  records: readonly RedFlagRecord[],
  negationWords: readonly string[],
  negationWindow: number,
): boolean {
  const text = input.toLowerCase().replace(/[‘’]/g, "'");
  const negation = new RegExp(String.raw`\b(?:${negationWords.join("|")})\b`);
  return records.some((r) =>
    (r.phrases ?? []).some(({ pattern, requires }) => {
      for (const m of text.matchAll(new RegExp(pattern, "g"))) {
        if (negated(negation, negationWindow, text, m.index)) continue;
        if (!requires || new RegExp(requires).test(text)) return true;
      }
      return false;
    }),
  );
}
