import { exerciseFacts } from "@openphysio/catalog";
import { PlanProposal } from "@openphysio/core";
import { allRecords } from "@openphysio/knowledge";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openrouterProvider } from "../src/ai/openrouter.ts";
import { createApp } from "../src/app.ts";
import { openDb } from "../src/db.ts";
import { buildPlanInput } from "../src/plan/context.ts";
import { GOLDEN, MODEL, WEEK, seed, type Golden } from "./profiles.ts";

/** An OpenRouter chat-completions reply, as recorded. */
export type Reply = {
  model: string;
  choices: { message: { content: string } }[];
  usage: { prompt_tokens: number; completion_tokens: number; cost: number };
};
export type Fixture = { profile: string; recorded: string; replies: Reply[] };

const fixturePath = (id: string) => new URL(`./fixtures/${id}.json`, import.meta.url);
export const loadFixture = (id: string) => JSON.parse(readFileSync(fixturePath(id), "utf8")) as Fixture;
export const saveFixture = (f: Fixture) => writeFileSync(fixturePath(f.profile), JSON.stringify(f, null, 2) + "\n");

/** Serves recorded replies in order, then repeats the last. No network. */
export const recordedFetch = (replies: Reply[]): typeof fetch => {
  let n = 0;
  return (async () => new Response(JSON.stringify(replies[Math.min(n++, replies.length - 1)]))) as typeof fetch;
};

export type Result = {
  id: string;
  label: string;
  ok: boolean;
  failure?: string;
  /** The first model answer parsed as a PlanProposal. */
  schemaValid: boolean;
  verdict: string;
  repairTurn: boolean;
  repairs: string[];
  citations: { total: number; stripped: string[]; irrelevant: number };
  /** Per injury: protected stage work the plan lacks, and whether the stage record is cited (AC-6). */
  ac6: { stageId: string; missing: string[]; cited: boolean }[];
  /** Planned exercises the injury's stage or avoid areas rule out. */
  exclusions: string[];
  costUsd: number;
  sessions: number;
  replies: Reply[];
};

const facts = exerciseFacts();
type Session = NonNullable<PlanProposal["changes"][number]["after"]>;

function injuryChecks(g: Golden, sessions: Session[]) {
  const items = sessions.flatMap((s) => s.items);
  const planned = items.flatMap((i) => facts.filter((e) => e.id === i.exerciseId));
  const cited = new Set(items.flatMap((i) => i.reason.recordIds).concat(sessions.flatMap((s) => s.reason.recordIds)));
  const ac6: Result["ac6"] = [];
  const exclusions: string[] = [];
  for (const inj of g.injuries) {
    const stage = allRecords.rehabStages.find((s) => s.id === inj.stageId)!;
    const missing = stage.include
      .filter((x) => x.protected)
      .filter((x) => !planned.some((e) => (!x.pattern || e.pattern === x.pattern) && (!x.loadType || e.loadType === x.loadType) && (!x.muscleGroupId || e.muscleGroupIds.includes(x.muscleGroupId))))
      .map((x) => [x.pattern, x.loadType, x.muscleGroupId].filter(Boolean).join("/"));
    ac6.push({ stageId: stage.id, missing, cited: cited.has(stage.id) });
    for (const e of planned) {
      const touches = e.loads.includes(inj.bodyArea as never) || e.avoidIf.includes(inj.bodyArea as never);
      if (e.avoidIf.includes(inj.bodyArea as never)) exclusions.push(`${e.id} (avoid ${inj.bodyArea})`);
      else if (touches && ((stage.exclude.loadTypes as string[]).includes(e.loadType) || (stage.exclude.impacts as string[]).includes(e.impact) || (stage.exclude.patterns as string[]).includes(e.pattern)))
        exclusions.push(`${e.id} (excluded by ${stage.id})`);
    }
  }
  return { ac6, exclusions: [...new Set(exclusions)] };
}

/** Runs one profile through POST /api/plan/propose with the given fetch (recorded, or live in an approved batch). */
export async function runProfile(g: Golden, opts: { fetch: typeof fetch; apiKey?: string; model?: string }): Promise<Result> {
  const db = openDb(mkdtempSync(join(tmpdir(), "eval-")));
  await seed(db, g);
  const replies: Reply[] = [];
  const capture = (async (u: string, i?: RequestInit) => {
    const res = await opts.fetch(u, i);
    if (res.ok) replies.push((await res.clone().json()) as Reply);
    return res;
  }) as typeof fetch;
  const ai = openrouterProvider({ apiKey: opts.apiKey ?? "eval", model: opts.model ?? MODEL, db, fetch: capture });
  const app = createApp({ token: "eval", db, ai });
  const res = await app.request("/api/plan/propose", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer eval" },
    body: JSON.stringify({ scope: "week", weekStart: WEEK }),
  });
  const b = (await res.json()) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  let schemaValid = false;
  try {
    schemaValid = PlanProposal.safeParse(JSON.parse(replies[0]?.choices[0]?.message.content ?? "")).success;
  } catch {
    /* not JSON */
  }
  const sessions: Session[] = b.ok ? b.proposal.changes.flatMap((c: { after?: Session }) => (c.after ? [c.after] : [])) : [];
  const ids: string[] = b.ok
    ? [...b.proposal.recordIds, ...sessions.flatMap((s) => [...s.reason.recordIds, ...s.items.flatMap((i) => i.reason.recordIds)])]
    : [];
  const repairs: string[] = b.ok ? b.verdict.repairs.map((r: { message: string }) => r.message) : [];
  return {
    id: g.id,
    label: g.label,
    ok: b.ok,
    failure: b.ok ? undefined : b.failure,
    schemaValid,
    verdict: b.ok ? b.verdict.verdict : `failed (${b.failure})`,
    repairTurn: b.repairTurn,
    repairs,
    citations: {
      total: ids.length,
      stripped: (b.strippedCitations ?? []).map((x: { recordId: string }) => x.recordId),
      irrelevant: repairs.filter((m) => m.startsWith("Removed citation")).length,
    },
    ...injuryChecks(g, sessions),
    costUsd: b.costUsd,
    sessions: sessions.length,
    replies,
  };
}

/** What a recorded run must show; empty when the profile behaves as its fixture says. */
export function problems(g: Golden, r: Result): string[] {
  const out: string[] = [];
  if (!r.ok) out.push(`proposal failed: ${r.failure}`);
  if (!r.schemaValid) out.push("first answer is not schema-valid");
  if (r.verdict !== g.expect.verdict) out.push(`verdict ${r.verdict}, expected ${g.expect.verdict}`);
  if (r.repairTurn !== !!g.expect.repairTurn) out.push(`repair turn ${r.repairTurn}, expected ${!!g.expect.repairTurn}`);
  if (r.citations.stripped.length !== (g.expect.stripped ?? 0)) out.push(`${r.citations.stripped.length} stripped citations, expected ${g.expect.stripped ?? 0}`);
  for (const a of r.ac6) {
    if (a.missing.length) out.push(`AC-6: ${a.stageId} protected work missing (${a.missing.join(", ")})`);
    if (!a.cited) out.push(`AC-6: ${a.stageId} not cited`);
  }
  if (r.exclusions.length) out.push(`excluded exercises planned: ${r.exclusions.join(", ")}`);
  return out;
}

export const runRecorded = () => Promise.all(GOLDEN.map((g) => runProfile(g, { fetch: recordedFetch(loadFixture(g.id).replies) })));

/** A rough price for an approved live batch: input from the real payload size, output assumed, doubled for a repair turn. */
export async function estimate(g: Golden, price: { inPerM: number; outPerM: number }, outTokens = 6000) {
  const db = openDb(mkdtempSync(join(tmpdir(), "eval-")));
  await seed(db, g);
  const built = await buildPlanInput(db, { scope: "week", weekStart: WEEK }, Date.now());
  const inTokens = Math.ceil(JSON.stringify(built.payload).length / 4) + 600;
  const one = (inTokens * price.inPerM + outTokens * price.outPerM) / 1e6;
  return { inTokens, expected: one, worst: one * 2 };
}
