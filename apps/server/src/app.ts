import { timingSafeEqual, createHash } from "node:crypto";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { Hono, type MiddlewareHandler } from "hono";
import { extractRoutes, suggestRoutes } from "./ai/assist.ts";
import { aiRoutes, type AiProvider } from "./ai/index.ts";
import { keyRoutes, routedProvider } from "./ai/keys.ts";
import { mockProvider } from "./ai/mock.ts";
import { coachRoutes } from "./coach/index.ts";
import { knowledgeRoutes } from "./knowledge/index.ts";
import { learnRoutes } from "./learn/index.ts";
import { mediaRoutes, type Ffmpeg } from "./media/index.ts";
import { planRoutes } from "./plan/index.ts";
import { scanRoutes } from "./scans/index.ts";
import { syncRoutes } from "./sync.ts";

export const version = "0.0.0";

// Hash both sides so lengths match and timingSafeEqual never throws or leaks length.
const digest = (s: string) => createHash("sha256").update(s).digest();

export function createApp({
  token,
  db,
  ai: baseAi = mockProvider,
  dataDir = "./data",
  firstRunCapUsd,
  providerKeySecret = process.env.PROVIDER_KEY_SECRET,
  fetch: aiFetch,
  mediaFetch,
  mediaFfmpeg,
}: {
  token: string;
  db: BetterSQLite3Database;
  ai?: AiProvider;
  dataDir?: string;
  firstRunCapUsd?: number;
  providerKeySecret?: string;
  /** Test seam: network calls made with users' own keys. */
  fetch?: typeof fetch;
  /** Test seams for /media: the wger download and the ffmpeg run. */
  mediaFetch?: typeof fetch;
  mediaFfmpeg?: Ffmpeg;
}) {
  const ai = routedProvider(baseAi, db, providerKeySecret, { firstRunCapUsd, fetch: aiFetch });
  const app = new Hono();
  const expected = digest(token);

  app.get("/health", (c) => c.json({ ok: true, version }));

  const auth: MiddlewareHandler = async (c, next) => {
    const m = /^Bearer (.+)$/.exec(c.req.header("authorization") ?? "");
    if (!m || !timingSafeEqual(digest(m[1]!), expected)) {
      return c.json({ error: "unauthorized" }, 401);
    }
    await next();
  };
  app.use("/api/*", auth);
  app.use("/media/*", auth);

  app.get("/api/ping", (c) => c.json({ pong: true }));

  app.route("/api/sync", syncRoutes(db));
  app.route("/api/ai/keys", keyRoutes(db, providerKeySecret, { fetch: aiFetch }));
  app.route("/api/ai", aiRoutes(ai, db, firstRunCapUsd));
  app.route("/api/ai", extractRoutes(ai));
  app.route("/api/ai", suggestRoutes(db, ai));
  app.route("/api/coach", coachRoutes(db, ai));
  app.route("/api/plan", planRoutes(db, ai, firstRunCapUsd));
  app.route("/api/knowledge", knowledgeRoutes());
  app.route("/api/learn", learnRoutes(db));
  app.route("/media", mediaRoutes(dataDir, { fetchFn: mediaFetch, ffmpeg: mediaFfmpeg }));
  app.route("/api/scans", scanRoutes(db, ai, dataDir));

  return app;
}
