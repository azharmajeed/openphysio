import { fileURLToPath } from "node:url";
import { getExercise, libraryExercises } from "@openphysio/catalog";
import { newRow, plannedSession, routine, setLog, workout } from "@openphysio/core";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { expect, test } from "vitest";
import { targetDraft } from "../lib/plan";
import type { Injury, Profile } from "../profile/db";
import { routineVerdict } from "../library/detail";
import { defaultItem, itemsFor, move, sessionFields, toProposalItems, typeOf } from "./model";
import { maxShown, starters, suggest, type SuggestCtx } from "./suggest";

const ctx = (o: Partial<SuggestCtx> = {}): SuggestCtx => ({ now: Date.UTC(2026, 11, 6), lastTrained: {}, equipment: ["band", "dumbbell", "gym"], injuries: [], dismissed: new Set(), ...o });
const push = libraryExercises.find((e) => e.pattern === "push" && e.equipment.includes("bodyweight"))!;

test("rows start at the dose record and reorder safely", () => {
  const i = defaultItem(push.id)!;
  expect(i.sets).toBeGreaterThan(0);
  expect(i.amount).toBeGreaterThan(0);
  expect(defaultItem("nope")).toBeUndefined();
  expect(itemsFor([push.id, "nope"])).toHaveLength(1);
  expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
  expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
});

test("session type follows the kit", () => {
  expect(typeOf(itemsFor([push.id]))).toBe("home");
  const gym = libraryExercises.find((e) => !e.equipment.some((q) => q === "bodyweight" || q === "band"))!;
  expect(typeOf(itemsFor([push.id, gym.id]))).toBe("gym");
});

test("suggestions: at most the record's number, each with a reason, none already in the routine, dismissable", () => {
  const items = itemsFor(libraryExercises.filter((e) => e.pattern === "push" && e.equipment.includes("bodyweight")).slice(0, 3).map((e) => e.id));
  const s = suggest(items, ctx());
  expect(maxShown).toBe(3);
  expect(s.length).toBeGreaterThan(0);
  expect(s.length).toBeLessThanOrEqual(maxShown);
  for (const x of s) {
    expect(x.reason.length).toBeGreaterThan(0);
    expect(items.some((i) => i.exerciseId === x.add)).toBe(false);
  }
  // all-push routine: balance asks for pulling
  expect(s.some((x) => x.id.startsWith("sug-balance-push-pull") && getExercise(x.add)?.pattern === "pull")).toBe(true);
  const gone = suggest(items, ctx({ dismissed: new Set(s.map((x) => x.id)) }));
  expect(gone.some((x) => s.some((y) => y.id === x.id))).toBe(false);
  expect(suggest([], ctx())).toEqual([]);
});

test("gap rule needs logs; a recent log silences it", () => {
  const items = itemsFor([push.id]);
  const gap = (s: ReturnType<typeof suggest>) => s.filter((x) => x.id.startsWith("sug-gap-"));
  // set the higher-weighted balance and pairing suggestions aside so the limit does not hide the gap ones
  const dismissed = new Set<string>();
  for (let s = suggest(items, ctx({ dismissed })).filter((x) => !x.id.startsWith("sug-gap-")); s.length; s = suggest(items, ctx({ dismissed })).filter((x) => !x.id.startsWith("sug-gap-"))) s.forEach((x) => dismissed.add(x.id));
  const now = Date.UTC(2026, 11, 6);
  expect(gap(suggest(items, ctx({ dismissed })))).toHaveLength(0); // nothing logged: nothing to compare
  const day = 86_400_000;
  const groups = ["quads", "hamstrings", "glutes", "calves", "abductors", "adductors", "tibialis", "hip_flexors", "abdominals", "lower_back", "chest", "shoulders", "upper_back", "lats", "biceps", "triceps", "forearms"];
  expect(gap(suggest(items, ctx({ dismissed, now, lastTrained: Object.fromEntries(groups.map((g) => [g, now - 30 * day])) }))).length).toBeGreaterThan(0);
  expect(gap(suggest(items, ctx({ dismissed, now, lastTrained: Object.fromEntries(groups.map((g) => [g, now - day])) })))).toHaveLength(0);
});

test("suggestions never offer an exercise an injury conflicts with", () => {
  const knee = { id: "i1", status: "active", deletedAt: null, bodyArea: "knee", avoidAreas: ["knee"], stageId: null } as unknown as Injury;
  const s = suggest(itemsFor([push.id]), ctx({ injuries: [knee], lastTrained: { chest: 1 } }));
  for (const x of s) expect(getExercise(x.add)?.avoidIf).not.toContain("knee");
});

test("starting points only when all their exercises fit the kit", () => {
  const all = starters(["band", "dumbbell", "gym"]);
  expect(all.length).toBeGreaterThan(0);
  expect(starters([]).length).toBeLessThan(all.length);
  for (const s of starters([])) for (const id of s.exerciseIds) expect(getExercise(id)?.equipment.some((q) => q === "bodyweight")).toBe(true);
});

test("a caution never blocks a routine; an injury conflict is a caution with the record reason", () => {
  const knee = { id: "i1", status: "active", deletedAt: null, bodyArea: "knee", avoidAreas: ["knee"], stageId: null } as unknown as Injury;
  const profile = { experience: "beginner", equipment: [], trainingDays: [], poolDays: [], sessionMinutes: null } as unknown as Profile;
  const ex = libraryExercises.find((e) => e.avoidIf.includes("knee"))!;
  const v = routineVerdict(toProposalItems(itemsFor([ex.id, push.id])), [knee], profile);
  expect(v.verdict).not.toBe("blocked");
  expect(v.issues.some((i) => i.message.startsWith(`${ex.id} conflicts with an active injury`))).toBe(true);
});

test("a routine runs and logs like a plan session", async () => {
  const db = drizzle(new Database(":memory:"));
  migrate(db, { migrationsFolder: fileURLToPath(new URL("../../../../packages/core/drizzle", import.meta.url)) });
  const items = itemsFor([push.id]);
  const r = { ...newRow(), name: "Push day", items: items as never };
  await db.insert(routine).values(r);
  const [saved] = await db.select().from(routine);
  expect(saved!.items).toEqual(items);

  // Start: a planned_session with source routine, items the player steps through
  const f = sessionFields({ id: r.id, name: r.name, items: saved!.items as never }, "2026-12-06");
  const p = { ...newRow(), ...f, warmup: f.warmup as never, items: f.items as never, reasons: [] as never };
  await db.insert(plannedSession).values(p);
  const [row] = await db.select().from(plannedSession);
  expect(row).toMatchObject({ source: "routine", routineId: r.id, status: "planned", title: "Push day" });
  const step = (row!.items as never as ReturnType<typeof sessionFields>["items"])[0]!;
  const e = getExercise(push.id)!;
  expect(targetDraft(e, step).reps).toBe(items[0]!.amount); // the player's target is the routine's dose

  // log a set against the planned session's workout, finish: marks it done (same statements as logdb)
  const w = { ...newRow(), type: row!.type, startedAt: 1000, endedAt: 2000, source: "manual" as const, plannedSessionId: row!.id };
  await db.insert(workout).values(w);
  await db.insert(setLog).values({ ...newRow(), workoutId: w.id, exerciseId: push.id, setIndex: 0, reps: step.amount, loadKg: null, rpe: 7, durationS: null, footContacts: null });
  await db.update(plannedSession).set({ status: "done" }).where(eq(plannedSession.id, row!.id));
  expect((await db.select().from(plannedSession))[0]!.status).toBe("done");
  expect(await db.select().from(setLog)).toHaveLength(1);
});
