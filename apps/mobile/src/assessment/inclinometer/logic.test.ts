import { allRecords } from "@openphysio/knowledge";
import { describe, expect, it } from "vitest";
import { placementText, steadyHold, tiltFromVertical, type Sample } from "./logic.ts";

const deg = (d: number) => (d * Math.PI) / 180;
// The inclinometer method's error band is the steadiness tolerance in the component.
const band = allRecords.measurementMethods.find((m) => m.id === "method-phone-inclinometer")!.errorBand!;

describe("tiltFromVertical", () => {
  it("reads the named axis against up (Android: the phone at rest reads +1 g upward)", () => {
    expect(tiltFromVertical({ x: 0, y: 1, z: 0 }, "y")).toBeCloseTo(0, 6); // upright, long edge vertical
    expect(tiltFromVertical({ x: 0, y: 0, z: 1 }, "y")).toBeCloseTo(90, 6); // flat on a table
    expect(tiltFromVertical({ x: 0, y: -1, z: 0 }, "y")).toBeCloseTo(180, 6); // upside down
    expect(tiltFromVertical({ x: 0, y: 0, z: 1 }, "z")).toBeCloseTo(0, 6); // screen up
  });
  it("reads a shin leaning 30 degrees forward on any side axis, whatever the roll", () => {
    const g = { x: Math.sin(deg(30)) * Math.cos(deg(40)), y: Math.cos(deg(30)), z: Math.sin(deg(30)) * Math.sin(deg(40)) };
    expect(tiltFromVertical(g, "y")).toBeCloseTo(30, 6);
  });
  it("does not depend on the size of the vector (in g or m/s²)", () => {
    expect(tiltFromVertical({ x: 9.81 * Math.sin(deg(20)), y: 9.81 * Math.cos(deg(20)), z: 0 }, "y")).toBeCloseTo(20, 6);
  });
  it("is null for a zero vector", () => {
    expect(tiltFromVertical({ x: 0, y: 0, z: 0 }, "x")).toBeNull();
  });
});

describe("steadyHold", () => {
  const samples = (angles: number[], stepMs = 100): Sample[] => angles.map((angle, i) => ({ t: i * stepMs, angle }));

  it("waits until the history covers the hold", () => {
    expect(steadyHold(samples([30, 30, 30]), 2, band)).toBeNull();
    expect(steadyHold([], 2, band)).toBeNull();
  });

  it("returns the median of the held window once steady within the tolerance", () => {
    const moving = [10, 20, 30, 40];
    const held = Array.from({ length: 21 }, (_, i) => 50 + (i % 3)); // 50, 51, 52 for 2 s
    const r = steadyHold(samples([...moving, ...held]), 2, band);
    expect(r).toEqual({ angle: 51, spread: 2, fromT: 400, toT: 2400 });
  });

  it("is null while the phone moves more than the tolerance inside the hold", () => {
    const wobble = Array.from({ length: 21 }, (_, i) => 50 + (i % 2) * (band + 1));
    expect(steadyHold(samples(wobble), 2, band)).toBeNull();
  });

  it("only the newest hold counts: a past steady stretch does not pass once moving again", () => {
    const steady = Array.from({ length: 21 }, () => 50);
    expect(steadyHold(samples([...steady, 70]), 2, band)).toBeNull();
  });
});

describe("placementText", () => {
  it("names the segment and the edge", () => {
    expect(placementText("shin", "y")).toBe("Hold the phone flat on your shin, its long edge along it.");
    expect(placementText("breastbone", "z")).toBe("Hold the phone flat against your breastbone, screen facing out.");
  });
});
