import type { BodyArea, Side } from "@openphysio/core";

/**
 * Body map geometry, cleaned up from docs/design/wireframes/index.html (D-25 q8: no new art).
 * viewBox 0 0 120 254. Regions are keyed by catalogue muscle group id. `half` shapes are drawn for the viewer's left
 * half and mirrored for the right, so the figure is symmetric; `centre` shapes straddle the midline.
 * Nothing is drawn at the groin; hip flexors and adductors stop short of the midline.
 */
export const VIEW_W = 120;
export const VIEW_H = 254;
export const HEAD = { cx: 60, cy: 15.5, r: 10.5 };
export const SILHOUETTE =
  "M60 27C57 27 55.5 29 55.5 32L55 35C50 38 43 38.5 37 40.5C31 42.5 27.5 47 26.5 54C25.5 64 24.5 76 23 88C21.5 100 19.5 112 18.5 122C17.5 128 16 132 15.5 137C15 142 16.5 146 19 146.5C21 147 22.5 144 23 140L24.5 131C27 120 29.5 109 31.5 99C33.5 89 35.5 78 37.5 68C38.5 78 39.5 92 40.5 104C38.5 113 37 124 37 136C37 154 39 172 41.5 190C40.5 204 40.5 220 43 236L41.5 245C41 249 46 251 52 250.5C53.5 250.5 54 249 54 247L53.5 238C55.5 222 56.5 206 55.5 192C56.5 174 57.5 154 58.5 138L60 136Z";
export const SEAMS = {
  front: "M60 66V112M53 77H67M53 89.5H67M53.5 101H66.5",
  back: "M60 34V80",
} as const;

export type View = "front" | "back";
export type Shape = { half?: string[]; centre?: string[] };

const SHOULDER =
  "M38 41.5C32 43 28 48 27.5 56C28 62 30.5 64.5 33.5 63C35 55 38.5 49 43.5 45.5C42 43 40 42 38 41.5Z";
const FOREARM = "M30.5 97C26.5 104 23.5 114 22 125L25.5 126C28.5 116 31 107 32.5 99.5Z";
const UPPER_ARM = "M34.5 64C31 69 29.5 78 30 89C31.5 93 34.5 92 35.5 88C37 79 37 70 34.5 64Z";
const CALF = "M43 198C40 208 41.5 222 46 229L52 229C55 221 55.5 207 52.5 198C49.5 193.5 45.5 193.5 43 198Z";

export const FRONT: Record<string, Shape> = {
  shoulders: { half: [SHOULDER] },
  chest: { half: ["M45 44C50 41.5 56 41 59 43L59 60.5C53.5 63.5 46 63 40 59C38.5 53 40.5 47.5 45 44Z"] },
  biceps: { half: [UPPER_ARM] },
  forearms: { half: [FOREARM] },
  abdominals: {
    // obliques are part of the abdominals group
    half: ["M41 62C44.5 64 48 66 50.5 68.5L51 107C47 105.5 44 102 42 96C40.5 85 40.2 73 41 62Z"],
    centre: ["M52.5 64L67.5 64C67.5 80 67.5 96 66.5 110C63 115 57 115 53.5 110C52.5 96 52.5 80 52.5 64Z"],
  },
  hip_flexors: { half: ["M41.5 109C45 111.5 48.5 115 51.5 120.5L49.5 122.5C46.5 118.5 43.5 115.5 40.5 113Z"] },
  quads: { half: ["M40.5 124C38.5 140 39 160 42 182C45 187 50 187 53 182.5C55.5 167 56.5 150 55.5 134C52 128 46 125 40.5 124Z"] },
  adductors: { half: ["M56.8 140C58.2 148 58.2 159 56.5 169C55.4 160 55.4 149 56.8 140Z"] },
  tibialis: { half: ["M44 197C42 208 42 221 44.5 233L47.5 233C47.5 221 47.5 208 46.5 197Z"] },
  calves: { half: ["M49.5 196C53.5 204 55 218 52.5 231L50 231C50 218 49.5 206 49.5 196Z"] },
};

export const BACK: Record<string, Shape> = {
  upper_back: {
    centre: ["M60 30L65 34C70 37 76 39 81 41.5C76 44 72 47 69 52L65 74L60 80L55 74L51 52C48 47 44 44 39 41.5C44 39 50 37 55 34Z"],
  },
  shoulders: { half: [SHOULDER] },
  triceps: { half: [UPPER_ARM] },
  forearms: { half: [FOREARM] },
  lats: { half: ["M41 52C44 58 49 62 51.5 66L54 77L56 96C51 96 46 92 43 86C40.5 76 40 63 41 52Z"] },
  lower_back: { half: ["M55 84L59 88L59 111L54 111Z"] },
  abductors: { half: ["M40 108C43 104 49 103 54 105L53 113C48 112 43 113 39.5 116Z"] },
  glutes: { half: ["M39.5 118C39 128 43 137 51 139C56.5 140 59 135 59 127C59 120 56.5 115 51 114.5C46 114.5 42 115.5 39.5 118Z"] },
  hamstrings: { half: ["M41 143C40 158 42 173 45.5 186L53.5 186C55.5 173 57 158 56.5 143C51.5 140.5 45.5 140.5 41 143Z"] },
  calves: { half: [CALF] },
};

export const MAPS: Record<View, Record<string, Shape>> = { front: FRONT, back: BACK };
/** Every muscle group id drawn on at least one view. */
export const REGION_IDS = [...new Set([...Object.keys(FRONT), ...Object.keys(BACK)])];

/** Mirror a left-half path for the right half. */
export const MIRROR = "matrix(-1 0 0 1 120 0)";

/** Bounding box of a path's points (absolute M/L/C only, as above); control points make it slightly loose. */
export function bbox(d: string) {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/**
 * Injury rings: centre [x, y] of the area on the viewer's-left half (x = 60 is the midline, drawn once).
 * Left of the subject is the viewer's right from the front, the viewer's left from the back.
 * Groin has no ring: nothing is drawn there. An area missing from a view is not on that view.
 */
const RING_R = 6.5;
const RINGS: Record<View, Partial<Record<BodyArea, [number, number]>>> = {
  front: {
    neck: [60, 33], shoulder: [35, 52], elbow: [32, 94], wrist: [21, 130], hip: [43, 115],
    knee: [47, 191], calf: [51, 214], ankle: [48, 240], foot: [47, 247],
  },
  back: {
    neck: [60, 33], shoulder: [35, 52], elbow: [32, 94], wrist: [21, 130], hip: [43, 112],
    upper_back: [60, 55], lower_back: [58, 98], hamstring: [49, 165], knee: [47, 191],
    calf: [47, 213], achilles: [49, 236], ankle: [48, 240], foot: [47, 247],
  },
};

/** Ring centres in viewBox units for the injured areas visible on this view. */
export function ringCentres(view: View, injured: { area: BodyArea; side?: Side | null }[]) {
  const out = new Map<string, { cx: number; cy: number; r: number }>();
  for (const { area, side } of injured) {
    const p = RINGS[view][area];
    if (!p) continue;
    const [x, y] = p;
    const wantLeft = side !== "right"; // null and "both" draw both sides
    const wantRight = side !== "left";
    // the viewer's-left half is the subject's right from the front, the subject's left from the back
    const viewerLeft = view === "front" ? wantRight : wantLeft;
    const viewerRight = view === "front" ? wantLeft : wantRight;
    if (viewerLeft || x === 60) out.set(`${x},${y}`, { cx: x, cy: y, r: RING_R });
    if (viewerRight && x !== 60) out.set(`${VIEW_W - x},${y}`, { cx: VIEW_W - x, cy: y, r: RING_R });
  }
  return [...out.values()];
}
