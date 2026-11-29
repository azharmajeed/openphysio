// Synthetic landmark frames for tests (no video). A standing body in MediaPipe world coordinates (metres, y down,
// origin at the hips); the tested knee is bent by `flex` degrees from straight. `facing: "side"` puts the shoulder line
// along the camera axis (side-on view), "front" puts it across the image.
import { POSE_LANDMARK_ORDER, type CameraSpec, type PoseFrame, type PoseLandmark } from "./landmarks.ts";

const lm = (x: number, y: number, z: number, visibility: number): PoseLandmark => ({ x, y, z, visibility });
const toImage = (x: number, y: number, z: number, visibility: number) => lm(0.5 + x * 0.4, 0.45 + y * 0.4, z, visibility);
const rad = (deg: number) => (deg * Math.PI) / 180;

export type FrameOptions = {
  t: number;
  flex?: number;
  facing?: "side" | "front";
  /** Visibility of every landmark. */
  visibility?: number;
  /** Move these landmarks out of the image (x beyond 1). */
  outOfFrame?: string[];
  noWorld?: boolean;
};

export function makeFrame(o: FrameOptions): PoseFrame {
  const flex = rad(o.flex ?? 0);
  const side = o.facing !== "front";
  const vis = o.visibility ?? 1;
  const world: PoseLandmark[] = [];
  const landmarks: PoseLandmark[] = [];
  POSE_LANDMARK_ORDER.forEach((name) => {
    const right = name.startsWith("right");
    // Body right is -z when side-on (camera sees the right side), +x when front-on.
    const across = right ? 1 : -1;
    const [ox, oz] = side ? [0, -across * 0.1] : [across * 0.1, 0];
    let [x, y] = [0, 0];
    if (name.endsWith("shoulder")) y = -0.5;
    if (name.endsWith("knee")) y = 0.4;
    if (name.endsWith("ankle") || name.endsWith("heel") || name.endsWith("foot-index")) {
      x = -0.4 * Math.sin(flex);
      y = 0.4 + 0.4 * Math.cos(flex);
    }
    const w = lm(x + ox, y, oz, vis);
    world.push(w);
    const img = toImage(w.x, w.y, w.z ?? 0, vis);
    landmarks.push(o.outOfFrame?.includes(name) ? { ...img, x: 1.2 } : img);
  });
  return o.noWorld ? { t: o.t, landmarks } : { t: o.t, landmarks, world };
}

/** Frames at 30 per second whose knee flex follows `flexAt(seconds)`. */
export function sequence(seconds: number, flexAt: (s: number) => number, extra: (s: number) => Partial<FrameOptions> = () => ({})): PoseFrame[] {
  const out: PoseFrame[] = [];
  for (let i = 0; i <= seconds * 30; i++) {
    const s = i / 30;
    out.push(makeFrame({ t: Math.round(s * 1000), flex: flexAt(s), ...extra(s) }));
  }
  return out;
}

/** The knee angle test, as a camera spec from a test record. */
export const kneeSpec: CameraSpec = {
  view: "side-on",
  angle: ["hip", "knee", "ankle"],
  plane: "sagittal",
  phase: "bottom",
  minConfidence: 0.6,
  minHoldSeconds: 2,
};
