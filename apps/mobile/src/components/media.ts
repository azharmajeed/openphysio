import { exerciseMedia, getLibraryExercise } from "@openphysio/catalog";

export type MediaEntry = {
  exerciseId: string;
  type: string;
  files?: string[];
  urls?: string[];
  match: string;
  differs?: string;
  attribution: string;
  check: string;
};

export type Demo =
  | { kind: "pair" | "gif" | "image"; entry: MediaEntry; files: string[] }
  | { kind: "video"; url: string; entry?: MediaEntry }
  | { kind: "none" };

/**
 * What a frame shows: a video URL prop wins; else the first bundled entry (the preferred one,
 * works offline); else nothing, and the frame shows the muscle fallback.
 */
export function chooseDemo(entries: MediaEntry[], exerciseId: string, videoUrl?: string): Demo {
  const mine = entries.filter((e) => e.exerciseId === exerciseId);
  if (videoUrl) return { kind: "video", url: videoUrl, entry: mine.find((e) => e.urls?.includes(videoUrl)) };
  const e = mine.find((m) => m.files?.length);
  if (!e) return { kind: "none" };
  return { kind: e.type === "image-pair" ? "pair" : e.type === "gif" ? "gif" : "image", entry: e, files: e.files! };
}

export const credit = (e?: MediaEntry) => e?.attribution;
export const closeNote = (e?: MediaEntry) =>
  e?.match === "close" ? `Close match${e.differs ? `: ${e.differs}` : ""}` : undefined;

export const demoFor = (exerciseId: string, videoUrl?: string) =>
  chooseDemo(exerciseMedia.entries as MediaEntry[], exerciseId, videoUrl);
export const primaryMuscles = (exerciseId: string) => getLibraryExercise(exerciseId)?.primaryMuscles ?? [];
