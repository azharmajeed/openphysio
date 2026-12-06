import type { Demo, MediaEntry } from "../components/media";

/** A cached loop wins; otherwise the bundled demo (image pair, GIF, image), which is the body-map fallback when there is none. */
export function pickDemo(bundled: Demo, loopUri: string | undefined, videoEntry?: MediaEntry): Demo {
  return loopUri ? { kind: "video", url: loopUri, entry: videoEntry } : bundled;
}

/** The server video entry for an exercise, if any and not hidden on this phone (D-27: no vetting gate). */
export const videoEntryFor = <E extends MediaEntry>(entries: E[], exerciseId: string, hidden: string[] = []) =>
  hidden.includes(exerciseId) ? undefined : entries.find((e) => e.exerciseId === exerciseId && e.type === "video");
