import {
  INJURY_FILTER_SOURCE_IDS,
  PAIN_MONITOR_SOURCE_IDS,
  SPIKE_GUARD_SOURCE_IDS,
} from "@openphysio/core";
import { exercises } from "@openphysio/catalog";
import { expect, test } from "vitest";
import { allRecords, getSource, loadNotes, loadRedFlags, searchNotes } from "./index.ts";

const notes = loadNotes();

test("every sourceId used in core, catalogue and notes is in the registry", () => {
  const used = new Set<string>([
    ...INJURY_FILTER_SOURCE_IDS,
    ...PAIN_MONITOR_SOURCE_IDS,
    ...SPIKE_GUARD_SOURCE_IDS,
    ...exercises.flatMap((e) => (e.sourceId ? [e.sourceId] : [])),
    ...notes.flatMap((n) => n.sourceIds),
  ]);
  const missing = [...used].filter((id) => !getSource(id));
  expect(missing).toEqual([]);
  expect(new Set(allRecords.sources.map((s) => s.id)).size).toBe(allRecords.sources.length);
});

test("notes: 20-40, valid, red-flags present", () => {
  expect(notes.length).toBeGreaterThanOrEqual(20);
  expect(notes.length).toBeLessThanOrEqual(40);
  expect(notes.find((n) => n.id === "red-flags")).toBeDefined();
});

test("red flags load in their current shape", () => {
  const r = loadRedFlags();
  expect(r.reply).toBeTruthy();
  expect(r.symptoms.length).toBeGreaterThan(0);
});

test("search ranks the relevant note first and attaches sources", () => {
  const hit = searchNotes(notes, "how much protein per kg")[0]!;
  expect(hit.id).toBe("protein-intake");
  expect(hit.sources[0]!.id).toBe("src-issn-protein-2017");
  expect(searchNotes(notes, "my knee locks and gives way", 3).map((h) => h.id)).toContain(
    "red-flags",
  );
  expect(searchNotes(notes, "swim breathing")[0]!.id).toBe("swim-technique");
  expect(searchNotes(notes, "zzzz")).toEqual([]);
  expect(searchNotes(notes, "run", 2).length).toBeLessThanOrEqual(2);
});
