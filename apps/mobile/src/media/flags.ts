import Storage from "expo-sqlite/kv-store";
import { useEffect, useState } from "react";

// D-27: the owner vets videos while using the app. Hide and flag stay on this phone (kv-store); not synced.
// ponytail: local only, a synced table needs a schema and migration; add when a second device matters.
export type Kv = { getItemSync(k: string): string | null; setItemSync(k: string, v: string): void };
export const FLAG_REASONS = [
  { id: "wrong_exercise", label: "Wrong exercise" },
  { id: "poor_form", label: "Poor form" },
  { id: "other", label: "Other" },
] as const;
export type FlagReason = (typeof FLAG_REASONS)[number]["id"];
export type VideoFlag = { exerciseId: string; reason: FlagReason; at: string };

const HIDDEN = "media.hiddenVideos";
const FLAGS = "media.videoFlags";
const read = <T>(kv: Kv, key: string): T[] => {
  try {
    return JSON.parse(kv.getItemSync(key) ?? "[]");
  } catch {
    return [];
  }
};
const listeners = new Set<() => void>();
const write = (kv: Kv, key: string, v: unknown[]) => {
  kv.setItemSync(key, JSON.stringify(v));
  listeners.forEach((l) => l());
};

export const hiddenVideos = (kv: Kv = Storage): string[] => read(kv, HIDDEN);
export const videoFlags = (kv: Kv = Storage): VideoFlag[] => read(kv, FLAGS);

export function setHidden(id: string, hidden: boolean, kv: Kv = Storage) {
  const rest = hiddenVideos(kv).filter((x) => x !== id);
  write(kv, HIDDEN, hidden ? [...rest, id] : rest);
}

/** One flag per exercise; flagging again replaces the note. */
export function flagVideo(id: string, reason: FlagReason, kv: Kv = Storage, now = new Date()) {
  write(kv, FLAGS, [...videoFlags(kv).filter((f) => f.exerciseId !== id), { exerciseId: id, reason, at: now.toISOString().slice(0, 10) }]);
}

export function clearFlag(id: string, kv: Kv = Storage) {
  write(kv, FLAGS, videoFlags(kv).filter((f) => f.exerciseId !== id));
}

/** Hidden and flag state, re-read whenever either changes. */
export function useVideoState(id?: string) {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  let hidden: string[] = [];
  let flags: VideoFlag[] = [];
  try {
    hidden = hiddenVideos();
    flags = videoFlags();
  } catch {
    // kv store unavailable (tests): nothing hidden
  }
  return { hidden, flags, isHidden: !!id && hidden.includes(id), flag: flags.find((f) => f.exerciseId === id) };
}
