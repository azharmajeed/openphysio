import { existsSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { exerciseMedia as media, libraryExercises as exercises } from "./index.ts";

const pkg = fileURLToPath(new URL("..", import.meta.url));
const ids = new Set(exercises.map((e) => e.id));
const LICENCES = ["CC-BY-SA-4.0", "CC0-1.0", "PD-USGov"];
const TYPES = ["image", "image-pair", "gif", "video"];

test("every media entry has a licence, attribution, source page and a check", () => {
  for (const e of media.entries) {
    const at = `${e.exerciseId} ${e.type}`;
    expect(ids.has(e.exerciseId), at).toBe(true);
    expect(TYPES, at).toContain(e.type);
    expect(LICENCES, at).toContain(e.licence);
    expect(e.attribution.trim().length, at).toBeGreaterThan(0);
    expect(e.author.trim().length, at).toBeGreaterThan(0);
    expect(e.sourcePage, at).toMatch(/^https:\/\//);
    expect(["exact", "close"], at).toContain(e.match);
    if (e.match === "close") expect(e.differs?.trim().length, `${at} differs`).toBeGreaterThan(0);
    expect(typeof e.aiGenerated, at).toBe("boolean");
    expect(e.check.trim().length, at).toBeGreaterThan(0);
  }
});

test("images are bundled files, videos are URLs only", () => {
  for (const e of media.entries) {
    const at = `${e.exerciseId} ${e.type}`;
    if (e.type === "video") {
      expect("files" in e, at).toBe(false);
      for (const u of e.urls ?? []) expect(u, at).toMatch(/^https:\/\//);
      expect(e.urls?.length, at).toBeGreaterThan(0);
    } else {
      expect("urls" in e, at).toBe(false);
      expect(e.files?.length, at).toBe(e.type === "image-pair" ? 2 : 1);
      for (const f of e.files ?? []) expect(existsSync(pkg + f), `${at} ${f}`).toBe(true);
    }
  }
});

test("bundled media stays under 20 MB and every file is referenced", () => {
  const dir = pkg + "media";
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) =>
    d.isFile(),
  );
  const bytes = files.reduce((n, d) => n + statSync(`${d.parentPath}/${d.name}`).size, 0);
  expect(bytes).toBeLessThan(20 * 1024 * 1024);
  const used = new Set(media.entries.flatMap((e) => e.files ?? []));
  for (const d of files) {
    const rel = `${d.parentPath}/${d.name}`.slice(pkg.length).replaceAll("\\", "/");
    expect(used.has(rel), rel).toBe(true);
  }
});

test("credits list every attribution once", () => {
  const credits = new Set(media.credits.map((c) => c.attribution));
  expect(credits.size).toBe(media.credits.length);
  for (const e of media.entries) expect(credits.has(e.attribution), e.attribution).toBe(true);
});

test("templates are catalogue ids without demo media", () => {
  for (const id of media.templates) {
    expect(ids.has(id), id).toBe(true);
    expect(
      media.entries.some((e) => e.exerciseId === id),
      id,
    ).toBe(false);
  }
});

test("YouTube watch links are embed-only and unvetted until Azhar checks them", () => {
  for (const w of media.watch) {
    expect(w.embedUrl).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$/);
    expect(w.licence).toMatch(/embed only/);
    expect(typeof w.vetted).toBe("boolean");
    if ("exerciseId" in w && w.exerciseId) expect(ids.has(w.exerciseId), w.exerciseId).toBe(true);
  }
});

test("coverage report (information only, never fails)", () => {
  const movements = exercises.filter((e) => !media.templates.includes(e.id));
  const has = (id: string, m?: string) =>
    media.entries.some((e) => e.exerciseId === id && (!m || e.match === m));
  const none = movements.filter((e) => !has(e.id)).map((e) => e.id);
  const closeOnly = movements.filter((e) => has(e.id) && !has(e.id, "exact")).map((e) => e.id);
  console.info(
    [
      `Exercise media coverage: ${movements.length - none.length} of ${movements.length} movements (${movements.length - none.length - closeOnly.length} exact, ${closeOnly.length} close only); ${media.templates.length} session templates use an icon.`,
      `Close only: ${closeOnly.join(", ")}`,
      `No media yet (${none.length}): ${none.join(", ")}`,
    ].join("\n"),
  );
});
