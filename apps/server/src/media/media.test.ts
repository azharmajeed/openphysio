import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { expect, test, vi } from "vitest";
import { createApp } from "../app.ts";
import { ffmpegArgs, mediaRoutes, vettedVideo, type Ffmpeg, type VideoEntry } from "./index.ts";
import { contactSheet } from "./sheet.ts";

const entry = (over: Partial<VideoEntry> = {}): VideoEntry => ({
  exerciseId: "back_squat",
  type: "video",
  urls: ["https://wger.de/media/exercise-video/615/a.mp4"],
  vetted: true,
  attribution: "Video: Goulart, via wger.de, CC BY-SA 4.0",
  ...over,
});

function setup(entries: VideoEntry[] = [entry()]) {
  const dir = mkdtempSync(join(tmpdir(), "media-"));
  const fetchFn = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]))) as unknown as typeof fetch;
  const ffmpeg = vi.fn<Ffmpeg>(async (args) => writeFileSync(args.at(-1)!, "LOOP"));
  const app = mediaRoutes(dir, { fetchFn, ffmpeg, entries });
  return { dir, fetchFn, ffmpeg, app };
}

test("serves a vetted video: fetches once, shrinks to a 480p loop, adds credit and resized note", async () => {
  const { dir, fetchFn, ffmpeg, app } = setup();
  const res = await app.request("/back_squat");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("video/mp4");
  expect(res.headers.get("x-media-note")).toBe("resized");
  expect(decodeURIComponent(res.headers.get("x-media-credit")!)).toContain("CC BY-SA 4.0");
  expect(await res.text()).toBe("LOOP");
  const args = ffmpeg.mock.calls[0]![0].join(" ");
  expect(args).toContain("scale=-2:480");
  expect(args).toContain("-t 6");
  expect(readdirSync(join(dir, "media-cache"))).toEqual(["back_squat.mp4"]);
  expect(existsSync(join(dir, "media-cache", "back_squat.mp4"))).toBe(true);

  const again = await app.request("/back_squat");
  expect(await again.text()).toBe("LOOP");
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(ffmpeg).toHaveBeenCalledTimes(1);
});

test("concurrent first requests share one fetch", async () => {
  const { fetchFn, app } = setup();
  const rs = await Promise.all([app.request("/back_squat"), app.request("/back_squat")]);
  expect(rs.map((r) => r.status)).toEqual([200, 200]);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("unvetted, unknown, bad ids and non-wger URLs are 404 and never fetched", async () => {
  const { fetchFn, app } = setup([
    entry({ vetted: false }),
    entry({ exerciseId: "yt", urls: ["https://www.youtube.com/watch?v=x"] }),
  ]);
  for (const id of ["back_squat", "yt", "nope", "..%2Fx"]) expect((await app.request(`/${id}`)).status, id).toBe(404);
  expect(fetchFn).not.toHaveBeenCalled();
});

test("a failed fetch or ffmpeg run is 502 and leaves no partial file; a retry works", async () => {
  const { dir, fetchFn, ffmpeg, app } = setup();
  vi.mocked(fetchFn).mockResolvedValueOnce(new Response("no", { status: 500 }));
  expect((await app.request("/back_squat")).status).toBe(502);
  ffmpeg.mockRejectedValueOnce(new Error("boom"));
  expect((await app.request("/back_squat")).status).toBe(502);
  expect(readdirSync(join(dir, "media-cache"))).toEqual([]);
  expect((await app.request("/back_squat")).status).toBe(200);
});

test("/media needs the bearer token", async () => {
  const dir = mkdtempSync(join(tmpdir(), "media-"));
  const app = createApp({ token: "t", db: drizzle(new Database(":memory:")), dataDir: dir });
  expect((await app.request("/media/back_squat")).status).toBe(401);
  expect((await app.request("/media/back_squat", { headers: { authorization: "Bearer t" } })).status).toBe(404);
});

test("every video in media.json is unvetted until Azhar vets it", async () => {
  const { exerciseMedia } = await import("@openphysio/catalog");
  const videos = (exerciseMedia.entries as VideoEntry[]).filter((e) => e.type === "video");
  expect(videos.length).toBeGreaterThan(0);
  for (const v of videos) expect(typeof v.vetted, v.exerciseId).toBe("boolean");
  expect(vettedVideo("back_squat")).toBeUndefined();
});

test("ffmpegArgs and the contact sheet", () => {
  expect(ffmpegArgs("in", "out").slice(-1)).toEqual(["out"]);
  const html = contactSheet([
    { exerciseId: "a<b", type: "video", urls: ["https://wger.de/x.mp4"], match: "close", differs: "bar", author: "G", sourcePage: "https://wger.de/p", check: "c" },
    { exerciseId: "img", type: "gif", match: "exact", author: "x", sourcePage: "https://x", check: "c" },
  ]);
  expect(html).toContain("a&lt;b");
  expect(html).toContain('href="https://wger.de/x.mp4"');
  expect(html).not.toContain(">img<");
});

test("media:sheet writes the real sheet", () => {
  const html = contactSheet();
  expect(html).toContain("Candidate videos to vet");
  expect(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).toContain("media:sheet");
});
