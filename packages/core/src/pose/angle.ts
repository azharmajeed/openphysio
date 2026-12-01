import { RAD_TO_DEG } from "../units.ts";
import { isReference, poseLandmark, type BodyLandmark, type CameraLandmark, type CameraSpec, type PoseFrame, type PoseLandmark, type PoseSide, type SignDirection } from "./landmarks.ts";

type V = { x: number; y: number; z: number };
const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V, b: V): V => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const len = (a: V) => Math.hypot(a.x, a.y, a.z);
const scale = (a: V, k: number): V => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const unit = (a: V): V | null => (len(a) > 0 ? scale(a, 1 / len(a)) : null);
const point = (p: PoseLandmark): V => ({ x: p.x, y: p.y, z: p.z ?? 0 });

/** World frame: y is down, so up is -y. */
const UP: V = { x: 0, y: -1, z: 0 };

/**
 * Body axes from the world landmarks of both shoulders and both hips: right, up and forward (up x right).
 * Null when any of the four is missing or they coincide.
 */
export function bodyAxes(world: readonly PoseLandmark[] | undefined): { right: V; up: V; forward: V } | null {
  const ls = poseLandmark(world, "left", "shoulder");
  const rs = poseLandmark(world, "right", "shoulder");
  const lh = poseLandmark(world, "left", "hip");
  const rh = poseLandmark(world, "right", "hip");
  if (!ls || !rs || !lh || !rh) return null;
  const across = add(sub(point(rs), point(ls)), sub(point(rh), point(lh)));
  const right = unit(sub(across, scale(UP, dot(across, UP))));
  return right && { right, up: UP, forward: cross(UP, right) };
}

const PLANE_NORMAL = { sagittal: "right", frontal: "forward", transverse: "up" } as const;

/**
 * The angle in degrees (0 to 180) at the middle landmark of spec.angle, measured in world coordinates after projecting
 * both limbs onto spec.plane (sagittal, frontal or transverse of the body, not of the camera). Null when a landmark
 * or the world coordinates are missing, or a limb has no length in that plane. With spec.signed the angle is negative
 * (-180 to 180) when the last limb points away from the named body direction; a limb exactly across it counts as positive.
 */
export function jointAngle(frame: PoseFrame, spec: CameraSpec, side: PoseSide): number | null {
  const axes = bodyAxes(frame.world);
  const [first, mid, last] = spec.angle;
  if (!axes || isReference(mid)) return null;
  const centre = poseLandmark(frame.world, side, mid);
  if (!centre) return null;
  const normal = axes[PLANE_NORMAL[spec.plane]];
  const limb = (name: CameraLandmark): V | null => {
    if (isReference(name)) return name === "vertical-up" ? axes.up : axes.forward;
    const p = poseLandmark(frame.world, side, name as BodyLandmark);
    return p ? sub(point(p), point(centre)) : null;
  };
  const flat = (v: V | null) => v && unit(sub(v, scale(normal, dot(v, normal))));
  const a = flat(limb(first));
  const c = flat(limb(last));
  if (!a || !c) return null;
  const angle = Math.atan2(len(cross(a, c)), dot(a, c)) * RAD_TO_DEG;
  return spec.signed && dot(c, signDirection(axes, spec.signed.positiveToward, side)) < 0 ? -angle : angle;
}

/** The body direction as a world vector. "outward" is away from the midline: toward the tested side's own right or left. */
function signDirection(axes: { right: V; up: V; forward: V }, to: SignDirection, side: PoseSide): V {
  const away = side === "right" ? axes.right : scale(axes.right, -1);
  const dirs = { up: axes.up, down: scale(axes.up, -1), forward: axes.forward, back: scale(axes.forward, -1), outward: away, inward: scale(away, -1) };
  return dirs[to];
}
