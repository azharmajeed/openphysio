import { bodyAxes } from "./angle.ts";
import { poseLandmark, requiredLandmarks, type CameraSpec, type PoseFrame, type PoseSide } from "./landmarks.ts";

export type FramingIssue = {
  code: "missing" | "out-of-frame" | "low-visibility" | "wrong-orientation" | "orientation-unknown";
  landmark?: string;
};

/**
 * Which way the body faces the camera, from the shoulder and hip lines in world coordinates: those lines run across
 * the image when front-on and along the camera axis when side-on. Null without world landmarks.
 */
export function bodyOrientation(frame: PoseFrame): "side-on" | "front-on" | null {
  const axes = bodyAxes(frame.world);
  if (!axes) return null;
  return Math.abs(axes.right.x) >= Math.abs(axes.right.z) ? "front-on" : "side-on";
}

/**
 * The framing check before a camera test (pattern 4.7): the test's landmarks on the tested side are present, inside the
 * frame by `margin` (a fraction of the image; defaults to the record's `framingMargin`, then none), visible above the record's confidence, and the body is
 * turned as the record says. Green frame only when `ok`. Light is measured from the pixels, not the pose, so not here.
 */
export function framingCheck(frame: PoseFrame, spec: CameraSpec, side: PoseSide, margin: number | undefined = spec.framingMargin): { ok: boolean; issues: FramingIssue[] } {
  const issues: FramingIssue[] = [];
  const inset = margin ?? 0;
  for (const name of requiredLandmarks(spec)) {
    const p = poseLandmark(frame.landmarks, side, name);
    if (!p) issues.push({ code: "missing", landmark: name });
    else if (p.x < inset || p.x > 1 - inset || p.y < inset || p.y > 1 - inset) issues.push({ code: "out-of-frame", landmark: name });
    else if ((p.visibility ?? 0) < spec.minConfidence) issues.push({ code: "low-visibility", landmark: name });
  }
  const view = bodyOrientation(frame);
  if (!view) issues.push({ code: "orientation-unknown" });
  else if (view !== spec.view) issues.push({ code: "wrong-orientation" });
  return { ok: issues.length === 0, issues };
}
