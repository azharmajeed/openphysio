// `pnpm --filter @openphysio/server eval:live`: a paid batch, only after Azhar approves it (AGENTS.md).
// Prints the estimated cost, then refuses unless EVAL_LIVE_APPROVED=1. EVAL_RECORD=1 also saves the replies as fixtures.
// Needs OPENROUTER_API_KEY in the environment; OPENROUTER_MODEL picks the model.
import { writeFileSync } from "node:fs";
import { GOLDEN, MODEL } from "./profiles.ts";
import { report } from "./report.ts";
import { estimate, problems, runProfile, saveFixture, type Result } from "./run.ts";

const price = { inPerM: Number(process.env.EVAL_PRICE_IN_PER_M) || 3, outPerM: Number(process.env.EVAL_PRICE_OUT_PER_M) || 15 };
const model = process.env.OPENROUTER_MODEL || MODEL;

const est = await Promise.all(GOLDEN.map((g) => estimate(g, price)));
const expected = est.reduce((n, e) => n + e.expected, 0);
const worst = est.reduce((n, e) => n + e.worst, 0);
console.log(`Live eval: ${GOLDEN.length} profiles on ${model} (assumed $${price.inPerM}/M in, $${price.outPerM}/M out, 6000 tokens out per call).`);
console.log(`Estimated cost: about $${expected.toFixed(2)}, up to $${worst.toFixed(2)} if every profile needs a repair turn. An estimate, not a quote.`);

if (process.env.EVAL_LIVE_APPROVED !== "1") {
  console.error("Refusing to run: this spends paid credits. Azhar approves the batch, then sets EVAL_LIVE_APPROVED=1.");
  process.exit(1);
}
const apiKey = process.env.OPENROUTER_API_KEY;
if (!apiKey) {
  console.error("OPENROUTER_API_KEY is not set.");
  process.exit(1);
}

const results: Result[] = [];
for (const g of GOLDEN) {
  const r = await runProfile(g, { fetch, apiKey, model });
  results.push(r);
  console.log(`${g.id}: ${r.verdict}, $${r.costUsd.toFixed(4)}`);
  if (process.env.EVAL_RECORD === "1" && r.replies.length)
    saveFixture({ profile: g.id, recorded: new Date().toISOString().slice(0, 10), replies: r.replies });
}
writeFileSync(new URL("./REPORT.live.md", import.meta.url), report(results, "live") + "\n");
const met = results.filter((r) => !problems(GOLDEN.find((g) => g.id === r.id)!, r).length).length;
console.log(`${met}/${results.length} profiles met their expectations (live runs vary; read the report). Report: apps/server/eval/REPORT.live.md`);
