import { execFile } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { exerciseMedia } from "@openphysio/catalog";
import { Hono } from "hono";

export type VideoEntry = {
  exerciseId: string;
  type: string;
  urls?: string[];
  vetted?: boolean;
  attribution: string;
};
export type Ffmpeg = (args: string[]) => Promise<void>;

/** 6 s, 480p tall, no audio, H.264: small enough for a phone cache (about 0.5 MB), loops in the player. */
export const ffmpegArgs = (src: string, out: string) => [
  "-y", "-i", src, "-t", "6", "-an",
  "-vf", "scale=-2:480", "-c:v", "libx264", "-crf", "28", "-preset", "veryfast",
  "-movflags", "+faststart", out,
];

export const runFfmpeg: Ffmpeg = (args) =>
  new Promise((resolve, reject) => execFile("ffmpeg", args, (e) => (e ? reject(e) : resolve())));

const ID = /^[a-z0-9_]+$/;
// Only wger is ever fetched (CC BY-SA 4.0, research section 5); nothing from YouTube.
const allowed = (u: string) => new URL(u).hostname === "wger.de";

/** The one vetted wger video for an exercise, or undefined. Unvetted videos are never served. */
export function vettedVideo(id: string, entries: VideoEntry[] = exerciseMedia.entries as VideoEntry[]) {
  const e = entries.find((x) => x.exerciseId === id && x.type === "video" && x.vetted === true);
  const url = e?.urls?.find(allowed);
  return e && url ? { entry: e, url } : undefined;
}

export function mediaRoutes(
  dataDir: string,
  {
    fetchFn = fetch,
    ffmpeg = runFfmpeg,
    entries,
  }: { fetchFn?: typeof fetch; ffmpeg?: Ffmpeg; entries?: VideoEntry[] } = {},
) {
  const dir = join(dataDir, "media-cache");
  const inflight = new Map<string, Promise<string>>();

  // Fetch the source once, shrink it, keep only the loop. Temp names end in .part so a crash never leaves a half file in place.
  async function build(id: string, url: string): Promise<string> {
    const out = join(dir, `${id}.mp4`);
    if (existsSync(out)) return out;
    mkdirSync(dir, { recursive: true });
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`source ${res.status}`);
    const src = join(dir, `${id}.src.part`);
    const tmp = join(dir, `${id}.loop.part.mp4`);
    try {
      writeFileSync(src, Buffer.from(await res.arrayBuffer()));
      await ffmpeg(ffmpegArgs(src, tmp));
      renameSync(tmp, out);
    } finally {
      rmSync(src, { force: true });
      rmSync(tmp, { force: true });
    }
    return out;
  }

  const app = new Hono();
  app.get("/:exerciseId", async (c) => {
    const id = c.req.param("exerciseId");
    const v = ID.test(id) ? vettedVideo(id, entries) : undefined;
    if (!v) return c.json({ error: "no vetted video" }, 404);
    try {
      const p = inflight.get(id) ?? build(id, v.url).finally(() => inflight.delete(id));
      inflight.set(id, p);
      const body = await readFile(await p);
      return c.body(body, 200, {
        "content-type": "video/mp4",
        "cache-control": "public, max-age=31536000, immutable",
        "x-media-credit": encodeURIComponent(v.entry.attribution),
        "x-media-note": "resized",
      });
    } catch {
      return c.json({ error: "could not prepare video" }, 502);
    }
  });
  return app;
}
