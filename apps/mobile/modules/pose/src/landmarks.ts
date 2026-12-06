import { STRIDE } from "./metrics";

/** One landmark as MediaPipe returns it (and as `@openphysio/core` PoseLandmark reads it). */
export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility: number;
  presence: number;
}

/** The flat `[x, y, z, visibility, presence, ...]` array of a PoseResult as landmark objects; empty when no person. */
export function unflatten(flat: readonly number[]): Landmark[] {
  const out: Landmark[] = [];
  for (let i = 0; i + STRIDE <= flat.length; i += STRIDE) {
    const [x = 0, y = 0, z = 0, visibility = 0, presence = 0] = flat.slice(i, i + STRIDE);
    out.push({ x, y, z, visibility, presence });
  }
  return out;
}
