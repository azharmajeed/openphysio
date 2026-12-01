import { readFileSync, writeFileSync } from "node:fs";
import { buildMediaMap } from "./mediaMapBuild.ts";

const media = JSON.parse(
  readFileSync(new URL("../../../packages/catalog/src/media.json", import.meta.url), "utf8"),
) as { entries: { files?: string[] }[] };
writeFileSync(
  new URL("../src/components/mediaMap.gen.ts", import.meta.url),
  buildMediaMap(media.entries.flatMap((e) => e.files ?? [])),
);
