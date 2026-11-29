// Builds src/exercises.json from free-exercise-db (public domain) + scripts/curated.ts.
// Run: pnpm --filter @openphysio/catalog import:fed (needs network). Commit the output.
import { writeFileSync } from "node:fs";
import { CREDITS, FACTS, rows } from "./curated.ts";

const FED_URL =
  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";
type Fed = { id: string; name: string; equipment: string | null; primaryMuscles: string[] };

const TYPES: Record<string, string> = {
  w: "warmup",
  l: "lower_strength",
  u: "upper_strength",
  b: "back_core",
  p: "plyo",
  m: "mobility",
  r: "run",
  s: "swim",
  c: "conditioning",
};
const MUSCLES: Record<string, string> = {
  quadriceps: "quads",
  abdominals: "abdominals",
  "middle back": "upper_back",
  "lower back": "lower_back",
  traps: "upper_back",
};
const equip = (e: string | null) =>
  e === "bands"
    ? "band"
    : e === "dumbbell" || e === "kettlebells"
      ? "dumbbell gym"
      : e && !["body only", "foam roll", "other"].includes(e)
        ? "gym"
        : "bodyweight";
const range = (s: string) => s.split("-").map(Number).slice(0, 2);
const list = (s: string) => s.split(" ").filter(Boolean);

const credit = (k: string) => {
  const c = CREDITS[k];
  if (!c) throw new Error(`unknown credit: ${k}`);
  return c;
};

const fed: Fed[] = await (await fetch(FED_URL)).json();
const byId = new Map(fed.map((f) => [f.id, f]));

const out = rows.map((r) => {
  const f = r.fed ? byId.get(r.fed) : undefined;
  if (r.fed && !f) throw new Error(`free-exercise-db id not found: ${r.fed}`);
  const [s0, s1 = s0] = range(r.sets);
  const [a0, a1 = a0] = range(r.amt);
  return {
    id: r.id,
    name: f?.name ?? r.o.n,
    sessionTypes: [...r.t].map((c) => TYPES[c]),
    equipment: list(r.o.eq ?? equip(f?.equipment ?? null)),
    loads: list(r.loads),
    ...FACTS[r.id],
    avoidIf: list(r.avoid),
    // `o.m` wins over free-exercise-db: it carries the audited fixes (MUSCLE_FIX in curated.ts).
    primaryMuscles: r.o.m ? list(r.o.m) : f ? f.primaryMuscles.map((m) => MUSCLES[m] ?? m) : [],
    cues: r.cues.split("|"),
    level: r.o.lv ?? 1,
    ...(r.o.role ? { role: r.o.role } : {}),
    ...(r.o.int ? { intensity: r.o.int } : {}),
    unit: r.unit,
    // Library additions have no default dose (sets ""): doses come from knowledge records (D-23).
    ...(r.sets ? { rx: { sets: [s0, s1], amount: [a0, a1] } } : {}),
    ...(r.o.fc ? { footContactsPerRep: r.o.fc } : {}),
    ...(r.o.reg ? { regressionId: r.o.reg } : {}),
    ...(r.o.prog ? { progressionId: r.o.prog } : {}),
    demo: { status: "film-it" },
    ...(r.o.credit ? { credit: credit(r.o.credit) } : {}),
  };
});
writeFileSync(
  new URL("../src/exercises.json", import.meta.url),
  JSON.stringify(out, null, 2) + "\n",
);
console.log(`wrote ${out.length} exercises`);
