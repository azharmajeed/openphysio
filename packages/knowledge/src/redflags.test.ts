import { expect, test } from "vitest";
import { all } from "./data.ts";
import { RED_FLAG_FIXTURE as fx, RED_FLAG_HITS, RED_FLAG_MISSES } from "./redflags.fixture.ts";
import { loadRedFlags } from "./index.ts";

const records = all.screeningItems.filter((s) => s.phrases?.length);

// Same logic as apps/server/src/coach/redflags.ts, fed from the screening records (what C24 will do).
const negation = new RegExp("\\b(?:" + fx.negation.join("|") + ")\\b");
const negated = (text: string, i: number) =>
  negation.test(
    (text.slice(0, i).split(/[.,;:!?]|\bbut\b|\bhowever\b/).pop() ?? "").trim().split(/\s+/).slice(-4).join(" "),
  );
function detect(input: string): boolean {
  const text = input.toLowerCase().replace(/[‘’]/g, "'");
  return records.some((r) =>
    r.phrases!.some(({ pattern, requires }) => {
      for (const m of text.matchAll(new RegExp(pattern, "g"))) {
        if (negated(text, m.index)) continue;
        if (!requires || new RegExp(requires).test(text)) return true;
      }
      return false;
    }),
  );
}

test("every current red-flag pattern is a screening phrase, unchanged", () => {
  const phrases = records.flatMap((r) => r.phrases!);
  expect(phrases).toHaveLength(fx.symptoms.length);
  for (const s of fx.symptoms) {
    const hit = phrases.find((p) => p.pattern === s.pattern);
    expect(hit, s.label).toBeDefined();
    expect(hit!.requires, s.label).toBe("requires" in s ? s.requires : undefined);
  }
});

test("the stop reply is the advice of every phrase record, and is a stop on yes", () => {
  for (const r of records) {
    expect(r.advice, r.id).toBe(fx.reply);
    expect(r.kind).toBe("red-flag");
    expect(r.stopWhen).toEqual({ answer: "yes" });
  }
});

test("negation words and patterns in red-flags.json still match the frozen fixture (C24 moves them)", () => {
  const cur = loadRedFlags();
  expect(cur.negation).toEqual([...fx.negation]);
  expect(cur.reply).toBe(fx.reply);
  expect(cur.symptoms.map((s) => s.pattern)).toEqual(fx.symptoms.map((s) => s.pattern));
});

test("a detector built from the records behaves as the server tests require", () => {
  for (const s of RED_FLAG_HITS) expect(detect(s), s).toBe(true);
  for (const s of RED_FLAG_MISSES) expect(detect(s), s).toBe(false);
});

test("pain bands never overlap and cover 0 to 10 for every pain kind", () => {
  for (const m of all.painModels)
    for (const kind of ["ache", "sharp", "swelling", "giving_way"] as const) {
      const bands = m.bands.filter((b) => !b.kinds || b.kinds.includes(kind));
      for (let score = 0; score <= 10; score++)
        expect(bands.filter((b) => score >= b.pain.min && score <= b.pain.max), `${m.id} ${kind} ${score}`).toHaveLength(1);
    }
});
