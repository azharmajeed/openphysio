import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { contactSheet } from "./sheet.ts";

const dir = process.env.DATA_DIR || "./data";
mkdirSync(dir, { recursive: true });
const out = join(dir, "media-sheet.html");
writeFileSync(out, contactSheet());
console.log(`Wrote ${out}`);
