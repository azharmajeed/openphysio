import { getSetting } from "@openphysio/core";
import { Directory, File, Paths } from "expo-file-system";
import { db } from "../db";
import { loadConfig } from "../sync";
import { loopFor, type Store } from "./loop";
import type { Item } from "./lru";
import { isWifi } from "./network";

const dir = () => new Directory(Paths.document, "media-loops");
const file = (id: string) => new File(dir(), `${id}.mp4`);
const index = () => new File(dir(), "index.json");

const store: Store = {
  async read() {
    const f = index();
    if (!f.exists) return [];
    try {
      return (JSON.parse(await f.text()) as Item[]).filter((i) => file(i.id).exists);
    } catch {
      return [];
    }
  },
  async save(items) {
    dir().create({ idempotent: true, intermediates: true });
    const f = index();
    if (!f.exists) f.create();
    f.write(JSON.stringify(items));
  },
  uri: (id) => file(id).uri,
  async download(id) {
    const cfg = await loadConfig();
    if (!cfg) throw new Error("no server");
    dir().create({ idempotent: true, intermediates: true });
    const f = await File.downloadFileAsync(`${cfg.url.replace(/\/+$/, "")}/media/${id}`, file(id), {
      headers: { authorization: `Bearer ${cfg.token}` },
      idempotent: true,
    });
    return f.size ?? 0;
  },
  async remove(id) {
    const f = file(id);
    if (f.exists) f.delete();
  },
};

/** Local URI of the cached loop for an exercise, fetching it on Wi-Fi if needed (limit from setting `video.cacheMb`). */
export async function cachedLoop(exerciseId: string): Promise<string | undefined> {
  return loopFor(exerciseId, { store, wifi: isWifi, limitMb: await getSetting(db, "video.cacheMb") });
}
