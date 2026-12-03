import type { Demo, MediaEntry } from "../components/media";

/** A cached loop wins; otherwise the bundled demo (image pair, GIF, image), which is the body-map fallback when there is none. */
export function pickDemo(bundled: Demo, loopUri: string | undefined, videoEntry?: MediaEntry): Demo {
  return loopUri ? { kind: "video", url: loopUri, entry: videoEntry } : bundled;
}

/** The vetted server video for an exercise, if any. Unvetted videos are never requested. */
export const vettedVideoEntry = <E extends MediaEntry & { vetted?: boolean }>(entries: E[], exerciseId: string) =>
  entries.find((e) => e.exerciseId === exerciseId && e.type === "video" && e.vetted === true);
