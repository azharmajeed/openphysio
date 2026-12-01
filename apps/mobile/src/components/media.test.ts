import { readFileSync } from "node:fs";
import { exerciseMedia } from "@openphysio/catalog";
import { expect, test } from "vitest";
import { buildMediaMap } from "../../scripts/mediaMapBuild.ts";
import { formatDose } from "./dose.ts";
import { chooseDemo, closeNote, type MediaEntry } from "./media.ts";

const e = (o: Partial<MediaEntry>): MediaEntry => ({
  exerciseId: "x", type: "image-pair", files: ["a", "b"], match: "exact", attribution: "c", check: "", ...o,
});

test("formatDose", () => {
  expect(formatDose({ sets: 3, amount: 10, unit: "reps" })).toBe("3 × 10");
  expect(formatDose({ sets: 3, amount: 30, unit: "seconds" })).toBe("3 × 30 s");
  expect(formatDose({ sets: 1, amount: 20, unit: "minutes" })).toBe("20 min");
});

test("chooseDemo: first bundled entry, video prop wins, none falls back", () => {
  const entries = [e({ type: "video", files: undefined, urls: ["https://v"] }), e({ type: "gif", files: ["g"] }), e({})];
  expect(chooseDemo(entries, "x").kind).toBe("gif");
  const v = chooseDemo(entries, "x", "https://v");
  expect(v.kind === "video" && v.entry?.urls).toEqual(["https://v"]);
  expect(chooseDemo(entries, "y").kind).toBe("none");
  expect(chooseDemo([entries[0]!], "x").kind).toBe("none");
});

test("closeNote only for close matches", () => {
  expect(closeNote(e({}))).toBeUndefined();
  expect(closeNote(e({ match: "close", differs: "sits back to a chair" }))).toBe("Close match: sits back to a chair");
});

test("mediaMap.gen.ts is up to date with media.json", () => {
  const files = exerciseMedia.entries.flatMap((x) => ("files" in x ? x.files : []) as string[]);
  const committed = readFileSync(new URL("./mediaMap.gen.ts", import.meta.url), "utf8");
  expect(committed).toBe(buildMediaMap(files));
});
