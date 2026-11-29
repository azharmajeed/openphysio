import { expect, test } from "vitest";
import { detectRedFlag } from "./redflags.ts";

// Real records and the full server cases live in apps/server (coach.test.ts) and packages/knowledge; core takes them as parameters.
const records = [
  { phrases: [{ pattern: String.raw`\bchest (?:pain|pressure)\b` }] },
  { phrases: [{ pattern: String.raw`\bfaint(?:ed|ing)?\b` }] },
  { phrases: [{ pattern: String.raw`\bfever\b`, requires: String.raw`\b(?:joint|joints)\b` }] },
  {},
];
const neg = ["no", "not", "without"];
const d = (s: string) => detectRedFlag(s, records, neg, 4);

test("detects, negates per clause, honours requires", () => {
  expect(d("I get chest pain on stairs")).toBe(true);
  expect(d("I don't know, I Fainted")).toBe(true);
  expect(d("no chest pain, just sore quads")).toBe(false);
  expect(d("no chest pain, but I fainted")).toBe(true);
  expect(d("fever and my joints hurt")).toBe(true);
  expect(d("fever only")).toBe(false);
  expect(d("how do I squat?")).toBe(false);
});
