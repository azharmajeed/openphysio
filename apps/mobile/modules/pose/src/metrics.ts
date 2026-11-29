// Dev-screen sanity metrics only. Production angle maths belongs in packages/core/src/pose (A11).

/** Numbers per landmark in the flat arrays: x, y, z, visibility, presence. */
export const STRIDE = 5;

/** MediaPipe's pose landmark indices used by the dev screen. */
export const LM = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

/** Skeleton edges drawn on the dev screen (subset of MediaPipe's POSE_CONNECTIONS). */
export const BONES: readonly (readonly [number, number])[] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [27, 31],
  [28, 32],
];

const LOWER = [LM.leftHip, LM.rightHip, LM.leftKnee, LM.rightKnee, LM.leftAnkle, LM.rightAnkle];

/** Mean visibility of hips, knees and ankles, or 0 when no pose. */
export function lowerBodyVisibility(lm: readonly number[]): number {
  if (lm.length < 33 * STRIDE) return 0;
  return LOWER.reduce((s, i) => s + (lm[i * STRIDE + 3] ?? 0), 0) / LOWER.length;
}

/**
 * Angle at b (degrees, 0-180) between points a-b-c, using x and y of the flat array.
 * `aspect` = image width / height, so normalised x and y are on the same scale.
 */
export function angleAt(lm: readonly number[], a: number, b: number, c: number, aspect = 1): number | undefined {
  if (lm.length < 33 * STRIDE) return undefined;
  const p = (i: number) => [(lm[i * STRIDE] ?? 0) * aspect, lm[i * STRIDE + 1] ?? 0] as const;
  const [ax, ay] = p(a);
  const [bx, by] = p(b);
  const [cx, cy] = p(c);
  const v1x = ax - bx;
  const v1y = ay - by;
  const v2x = cx - bx;
  const v2y = cy - by;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (n === 0) return undefined;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Left knee angle (hip-knee-ankle); 180 = straight leg. */
export function leftKneeAngle(lm: readonly number[], aspect = 1): number | undefined {
  return angleAt(lm, LM.leftHip, LM.leftKnee, LM.leftAnkle, aspect);
}
