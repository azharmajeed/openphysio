import { VOICE_SCHEMAS } from "@openphysio/core";
import { describe, expect, it, vi } from "vitest";
import { interpret, type ExtractHook } from "./interpret";
import { injuryParser, setLogParser } from "./parsers";

const HITS = ["I have chest pain when I run", "I fainted after my set", "numbness spreading down my leg", "no chest pain, but I fainted"];
const MISSES = ["no chest pain, just sore quads", "I did not faint, just tired", "I never get night pain", "8 reps at 20 kilos"];
const setCfg = (parse = setLogParser({ timed: false }), extract?: ExtractHook) => ({ schema: VOICE_SCHEMAS["set-log"], parse, extract });

describe("red flags run before any parser (AC-16)", () => {
  it("a red-flag transcript stops: parser and extract are never called", async () => {
    const parse = vi.fn(setLogParser({ timed: false }));
    const extract = vi.fn<ExtractHook>(async () => ({ fields: { reps: 5 }, uncertain: [] }));
    const out = await interpret("ten reps but I have chest pain", setCfg(parse, extract));
    expect(out.kind).toBe("stop");
    expect(parse).not.toHaveBeenCalled();
    expect(extract).not.toHaveBeenCalled();
  });

  it("the check runs first even when it is the only thing wired (order of calls)", async () => {
    const calls: string[] = [];
    const parse = (t: string) => (calls.push("parse"), setLogParser({ timed: false })(t));
    await interpret("8 reps", setCfg(parse), () => (calls.push("check"), false));
    expect(calls).toEqual(["check", "parse"]);
  });

  it("a negated phrase is not a red flag and parses normally", async () => {
    const out = await interpret("no chest pain, 8 reps at 20 kilos", setCfg());
    expect(out).toMatchObject({ kind: "fields", values: { reps: 8, loadKg: 20 } });
  });

  it.each(HITS)("stops on: %s", async (s) => expect((await interpret(s, setCfg())).kind).toBe("stop"));
  it.each(MISSES)("does not stop on: %s", async (s) => expect((await interpret(s, setCfg())).kind).not.toBe("stop"));

  it("a red flag reported by the extract hook also stops", async () => {
    const out = await interpret("eight reps", setCfg(undefined, async () => ({ fields: {}, uncertain: [], redFlag: true })));
    expect(out.kind).toBe("stop");
  });
});

describe("extract hook and fallback", () => {
  it("uses extract when it answers, validated by the schema (a bad field is dropped)", async () => {
    const out = await interpret("whatever", setCfg(undefined, async () => ({ fields: { reps: 8, rpe: 99 }, uncertain: ["reps", "rpe"] })));
    expect(out).toEqual({ kind: "fields", values: { reps: 8 }, uncertain: ["reps"], source: "extract" });
  });
  it("falls back to the phone parser when extract is null or throws", async () => {
    for (const extract of [async () => null, async () => Promise.reject(new Error("offline"))]) {
      expect(await interpret("8 reps", setCfg(undefined, extract))).toMatchObject({ kind: "fields", source: "phone", values: { reps: 8 } });
    }
  });
  it("empty when nothing was understood", async () => {
    expect(await interpret("um", setCfg())).toEqual({ kind: "empty" });
  });
});

describe("parsers", () => {
  it("set log: unit-less load is flagged, 'same again' repeats the last set", async () => {
    expect(await interpret("8 at 20", setCfg())).toMatchObject({ values: { reps: 8, loadKg: 20 }, uncertain: ["loadKg"] });
    expect(await interpret("8 reps 20 kilos rpe 7", setCfg())).toMatchObject({ values: { reps: 8, loadKg: 20, rpe: 7 }, uncertain: [] });
    const last = { reps: 10, loadKg: 15, durationS: 0, rpe: 6 };
    expect(await interpret("same again", setCfg(setLogParser({ timed: false, last })))).toMatchObject({ values: { reps: 10, loadKg: 15, rpe: 6 } });
  });
  it("set log, timed: duration, not reps; load number is not read as seconds", async () => {
    const cfg = setCfg(setLogParser({ timed: true }));
    expect(await interpret("40 seconds with 10 kilos", cfg)).toMatchObject({ values: { durationS: 40, loadKg: 10 } });
  });
  it("injury: area, side, onset and note", () => {
    const h = injuryParser("I hurt my left knee in March, it aches after running", new Date(2026, 5, 15));
    expect(h.fields).toMatchObject({ bodyArea: "knee", side: "left", onset: "2026-03" });
    expect(VOICE_SCHEMAS.injury.safeParse(h.fields).success).toBe(true);
  });
});
