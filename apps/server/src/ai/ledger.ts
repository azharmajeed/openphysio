import { appSetting, getSetting } from "@openphysio/core";
import { eq, gte, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { aiUsage } from "../db.ts";
import { AiCapError, AiConsentError } from "./types.ts";

type Db = BetterSQLite3Database;

const monthStart = (now: number) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
};

export async function rawSetting(db: Db, key: string) {
  const [row] = await db.select().from(appSetting).where(eq(appSetting.id, key));
  return row && row.deletedAt === null ? { value: row.value } : undefined;
}

/** Synced setting; before the phone has synced one, `firstRun` (the .env value) beats the default. */
export async function monthlyCap(db: Db, firstRun?: number) {
  if (firstRun !== undefined && !(await rawSetting(db, "ai.monthlyCapUsd"))) return firstRun;
  return Number(await getSetting(db, "ai.monthlyCapUsd"));
}

export async function usage(db: Db, now = Date.now(), firstRunCap?: number) {
  const since = monthStart(now);
  const [tot] = await db
    .select({
      spent: sql<number>`coalesce(sum(${aiUsage.costUsd}), 0)`,
      calls: sql<number>`count(*)`,
    })
    .from(aiUsage)
    .where(gte(aiUsage.at, since));
  const byFeature = await db
    .select({ feature: aiUsage.feature, costUsd: sql<number>`sum(${aiUsage.costUsd})` })
    .from(aiUsage)
    .where(gte(aiUsage.at, since))
    .groupBy(aiUsage.feature);
  const capUsd = await monthlyCap(db, firstRunCap);
  const warnPct = Number(await getSetting(db, "ai.warnAtPercent"));
  const spentUsd = tot?.spent ?? 0;
  return {
    month: new Date(since).toISOString().slice(0, 7),
    spentUsd,
    capUsd,
    calls: tot?.calls ?? 0,
    byFeature,
    warn: spentUsd >= (capUsd * warnPct) / 100,
    capReached: spentUsd >= capUsd,
  };
}

/** Throws unless AI is on, consent for this provider is recorded, and the monthly cap has room. */
export async function assertCanCall(db: Db, provider: string, now: number, firstRunCap?: number) {
  const on = (await rawSetting(db, "ai.enabled"))?.value === true;
  const consent = await rawSetting(db, `ai.consent.${provider}`);
  if (!on || !consent?.value)
    throw new AiConsentError(`AI is off or consent for ${provider} is not recorded`);
  const u = await usage(db, now, firstRunCap);
  if (u.capReached) throw new AiCapError(`monthly AI cap of $${u.capUsd} reached`);
}

export async function record(
  db: Db,
  r: {
    feature: string;
    provider: string;
    model: string;
    tokensIn: number;
    tokensOut: number;
    costUsd: number;
  },
  now = Date.now(),
) {
  await db.insert(aiUsage).values({ at: now, ...r });
}
