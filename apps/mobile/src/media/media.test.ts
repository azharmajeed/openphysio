import { expect, test, vi } from "vitest";
import { loopFor, type Store } from "./loop";
import { put, touch, type Item } from "./lru";
import { isWifi } from "./network";
import { clearFlag, flagVideo, hiddenVideos, setHidden, videoFlags } from "./flags";
import { pickDemo, videoEntryFor } from "./pick";

vi.mock("expo-sqlite/kv-store", () => ({ default: {} }));

const MB = 1024 * 1024;

test("put evicts least recently used items until the total fits", () => {
  const items: Item[] = [
    { id: "a", bytes: 4 * MB, at: 1 },
    { id: "b", bytes: 4 * MB, at: 2 },
  ];
  const r = put(touch(items, "a", 5), { id: "c", bytes: 4 * MB, at: 6 }, 10 * MB);
  expect(r.evict).toEqual(["b"]);
  expect(r.items.map((i) => i.id)).toEqual(["a", "c"]);
});

test("put replaces an item of the same id and drops one bigger than the limit", () => {
  expect(put([{ id: "a", bytes: MB, at: 1 }], { id: "a", bytes: 2 * MB, at: 2 }, 5 * MB).items).toEqual([{ id: "a", bytes: 2 * MB, at: 2 }]);
  expect(put([], { id: "big", bytes: 9 * MB, at: 1 }, 5 * MB)).toEqual({ items: [], evict: ["big"] });
});

function fakeStore(initial: Item[] = [], bytes = 3 * MB) {
  let items = initial;
  const s = {
    read: async () => items,
    save: async (i: Item[]) => void (items = i),
    uri: (id: string) => `file:///${id}.mp4`,
    download: vi.fn<(id: string) => Promise<number>>(async () => bytes),
    remove: vi.fn<(id: string) => Promise<void>>(async () => {}),
  } satisfies Store;
  return { s, items: () => items };
}

test("on Wi-Fi a missing loop is downloaded and indexed", async () => {
  const f = fakeStore();
  expect(await loopFor("squat", { store: f.s, wifi: async () => true, limitMb: 200, now: () => 1 })).toBe("file:///squat.mp4");
  expect(f.s.download).toHaveBeenCalledOnce();
  expect(f.items()).toEqual([{ id: "squat", bytes: 3 * MB, at: 1 }]);
});

test("a cached loop is used offline and marked as recently used", async () => {
  const f = fakeStore([{ id: "squat", bytes: MB, at: 1 }]);
  expect(await loopFor("squat", { store: f.s, wifi: async () => false, limitMb: 200, now: () => 9 })).toBe("file:///squat.mp4");
  expect(f.s.download).not.toHaveBeenCalled();
  expect(f.items()[0]!.at).toBe(9);
});

test("off Wi-Fi and not cached: no download, no loop", async () => {
  const f = fakeStore();
  expect(await loopFor("squat", { store: f.s, wifi: async () => false, limitMb: 200 })).toBeUndefined();
  expect(f.s.download).not.toHaveBeenCalled();
});

test("a download over the limit evicts the oldest loop; a failed download returns undefined", async () => {
  const f = fakeStore([{ id: "old", bytes: 3 * MB, at: 1 }]);
  await loopFor("new", { store: f.s, wifi: async () => true, limitMb: 4, now: () => 2 });
  expect(f.s.remove).toHaveBeenCalledWith("old");
  expect(f.items().map((i) => i.id)).toEqual(["new"]);
  const bad = fakeStore();
  bad.s.download.mockRejectedValueOnce(new Error("net"));
  expect(await loopFor("x", { store: bad.s, wifi: async () => true, limitMb: 200 })).toBeUndefined();
});

const net = (type: string, isConnected = true) => () => ({ getNetworkStateAsync: async () => ({ type, isConnected }) });
const noModule = () => {
  throw new Error("Cannot find native module ExpoNetwork");
};

test("isWifi: module present on Wi-Fi is true; cellular, offline, missing module or error are false", async () => {
  expect(await isWifi(net("WIFI"))).toBe(true);
  expect(await isWifi(net("CELLULAR"))).toBe(false);
  expect(await isWifi(net("WIFI", false))).toBe(false);
  expect(await isWifi(noModule)).toBe(false);
  expect(
    await isWifi(() => ({
      getNetworkStateAsync: async () => {
        throw new Error("x");
      },
    })),
  ).toBe(false);
});

test("module present on Wi-Fi fetches; module missing or cellular never fetches", async () => {
  const on = fakeStore();
  expect(await loopFor("squat", { store: on.s, wifi: () => isWifi(net("WIFI")), limitMb: 200 })).toBeDefined();
  expect(on.s.download).toHaveBeenCalledOnce();
  for (const loader of [noModule, net("CELLULAR")]) {
    const f = fakeStore();
    expect(await loopFor("squat", { store: f.s, wifi: () => isWifi(loader), limitMb: 200 })).toBeUndefined();
    expect(f.s.download).not.toHaveBeenCalled();
  }
});

test("fallback choice: loop, else image pair, else body-map fallback", () => {
  const entry = { exerciseId: "e", type: "image-pair", files: ["a", "b"], match: "exact", attribution: "x", check: "c" };
  const pair = { kind: "pair" as const, entry, files: ["a", "b"] };
  expect(pickDemo(pair, "file:///e.mp4")).toMatchObject({ kind: "video", url: "file:///e.mp4" });
  expect(pickDemo(pair, undefined)).toBe(pair);
  expect(pickDemo({ kind: "none" }, undefined)).toEqual({ kind: "none" });
});

test("unvetted videos are picked; hidden ones fall back", () => {
  const v = { exerciseId: "e", type: "video", match: "exact", attribution: "x", check: "c", vetted: false };
  expect(videoEntryFor([v], "e")).toBeDefined();
  expect(videoEntryFor([v], "other")).toBeUndefined();
  expect(videoEntryFor([v], "e", ["e"])).toBeUndefined();
});

test("hide and flag persist per exercise", () => {
  const m = new Map<string, string>();
  const kv = { getItemSync: (k: string) => m.get(k) ?? null, setItemSync: (k: string, x: string) => void m.set(k, x) };
  setHidden("e", true, kv);
  setHidden("e", true, kv);
  expect(hiddenVideos(kv)).toEqual(["e"]);
  setHidden("e", false, kv);
  expect(hiddenVideos(kv)).toEqual([]);
  flagVideo("e", "poor_form", kv, new Date("2026-12-06T10:00:00Z"));
  flagVideo("e", "other", kv, new Date("2026-12-07T10:00:00Z"));
  expect(videoFlags(kv)).toEqual([{ exerciseId: "e", reason: "other", at: "2026-12-07" }]);
  clearFlag("e", kv);
  expect(videoFlags(kv)).toEqual([]);
});
