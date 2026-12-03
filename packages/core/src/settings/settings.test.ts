import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import defaults from "./defaults.json" with { type: "json" };
import { memDb } from "../db/testdb.ts";
import { getSetting, setSetting } from "./index.ts";

const { db, applyMigrations } = memDb();
await applyMigrations();

test("getSetting falls back to the default, then follows the user's value", async () => {
  expect(await getSetting(db, "ai.monthlyCapUsd")).toBe(30);
  expect(await getSetting(db, "ai.model.planner")).toBe("anthropic/claude-sonnet-5.5");
  await setSetting(db, "ai.monthlyCapUsd", 12);
  await setSetting(db, "ai.monthlyCapUsd", 15);
  expect(await getSetting(db, "ai.monthlyCapUsd")).toBe(15);
  expect(await getSetting(db, "video.cacheMb")).toBe(200);
});

test("voice recognition stays on the phone unless switched on (TP-005 8.1)", async () => {
  expect(defaults["voice.offDeviceRecognition"]).toBe(false);
  expect(await getSetting(db, "voice.offDeviceRecognition")).toBe(false);
});

test("defaults match D-25", () => {
  expect(defaults).toMatchObject({
    "ai.monthlyCapUsd": 30,
    "ai.liveAgentCapUsd": 5,
    "ai.warnAtPercent": 80,
    "video.cacheMb": 200,
    theme: "system",
    "ai.drafter": "rules",
    "ai.model.fast": "anthropic/claude-haiku-5.5",
  });
});

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === "settings" ? [] : sources(p);
    return /\.ts$/.test(f) && !/\.test\.ts$/.test(f) ? [p] : [];
  });

test("no default is duplicated as a literal elsewhere in core", () => {
  const code = sources(fileURLToPath(new URL("..", import.meta.url)))
    .map((p) => readFileSync(p, "utf8"))
    .join("\n");
  for (const [key, v] of Object.entries(defaults)) {
    const last = key.split(".").pop()!;
    const dup =
      typeof v === "string" && v.length > 8
        ? code.includes(`"${v}"`)
        : new RegExp(String.raw`\b${last}\W{1,4}${v}\b`).test(code);
    expect(dup, key).toBe(false);
  }
});
