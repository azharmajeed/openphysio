// `pnpm --filter @openphysio/server eval`: the recorded suite. Writes REPORT.md, exits 1 if a check fails.
import { writeFileSync } from "node:fs";
import { GOLDEN } from "./profiles.ts";
import { report } from "./report.ts";
import { problems, runRecorded } from "./run.ts";

const results = await runRecorded();
writeFileSync(new URL("./REPORT.md", import.meta.url), report(results, "recorded") + "\n");
const failed = results.filter((r) => problems(GOLDEN.find((g) => g.id === r.id)!, r).length);
console.log(`${results.length - failed.length}/${results.length} profiles ok; report written to apps/server/eval/REPORT.md`);
process.exitCode = failed.length ? 1 : 0;
