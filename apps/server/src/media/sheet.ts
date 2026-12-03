import { exerciseMedia } from "@openphysio/catalog";

type E = {
  exerciseId: string;
  type: string;
  urls?: string[];
  vetted?: boolean;
  match: string;
  differs?: string;
  author: string;
  sourcePage: string;
  check: string;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Contact sheet of candidate wger videos: links only, nothing is downloaded. Azhar vets, then sets `vetted: true` in media.json. */
export function contactSheet(entries: E[] = exerciseMedia.entries as E[]): string {
  const rows = entries
    .filter((e) => e.type === "video")
    .map((e) => {
      const links = (e.urls ?? []).map((u, i) => `<a href="${esc(u)}">video ${i + 1}</a>`).join(" · ");
      return `<tr><td>${esc(e.exerciseId)}</td><td>${esc(e.match)}${e.differs ? `: ${esc(e.differs)}` : ""}</td><td>${esc(e.check)}</td><td>${esc(e.author)}</td><td>${links} · <a href="${esc(e.sourcePage)}">page</a></td><td>${e.vetted ? "vetted" : "no"}</td></tr>`;
    });
  return `<!doctype html><meta charset="utf-8"><title>Candidate videos</title>
<style>body{font:14px system-ui;margin:16px}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left;vertical-align:top}table{border-collapse:collapse}</style>
<h1>Candidate videos to vet (${rows.length})</h1>
<p>Links only. Watch each, check nothing in the frame is unsuitable for bystanders, then set <code>"vetted": true</code> on that entry in packages/catalog/src/media.json.</p>
<table><tr><th>Exercise</th><th>Match</th><th>What to check</th><th>Author</th><th>Links</th><th>Vetted</th></tr>
${rows.join("\n")}
</table>`;
}
