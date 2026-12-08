import { describe, expect, it } from "vitest";
import { findSpot, nudgeAway, placePhoto, type Placement } from "./wall";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("placePhoto", () => {
  it("keeps photos inside the board with ±6° rotation", () => {
    let list: Placement[] = [];
    const rand = seeded(1);
    for (let i = 0; i < 40; i++) list = placePhoto(list, `p${i}`, rand);
    for (const p of list) {
      expect(p.x).toBeGreaterThanOrEqual(0.12);
      expect(p.x).toBeLessThanOrEqual(0.88);
      expect(p.y).toBeGreaterThanOrEqual(0.18);
      expect(p.y).toBeLessThanOrEqual(0.82);
      expect(Math.abs(p.rotate)).toBeLessThanOrEqual(3);
    }
  });

  it("stacks the oldest photos once the table is full", () => {
    let list: Placement[] = [];
    const rand = seeded(2);
    for (let i = 0; i < 25; i++) list = placePhoto(list, `p${i}`, rand, 18);
    expect(list.filter((p) => !p.stacked)).toHaveLength(18);
    expect(list.filter((p) => p.stacked).map((p) => p.id)).toEqual(
      ["p0", "p1", "p2", "p3", "p4", "p5", "p6"],
    );
    expect(list.at(-1)!.stacked).toBe(false);
  });

  it("ignores duplicates", () => {
    const once = placePhoto([], "a", seeded(3));
    expect(placePhoto(once, "a", seeded(4))).toBe(once);
  });

  it("spreads photos out instead of piling them up", () => {
    let list: Placement[] = [];
    const rand = seeded(5);
    for (let i = 0; i < 10; i++) list = placePhoto(list, `p${i}`, rand);
    let minGap = Infinity;
    for (const a of list)
      for (const b of list)
        if (a !== b) minGap = Math.min(minGap, Math.hypot((a.x - b.x) * (16 / 9), a.y - b.y));
    expect(minGap).toBeGreaterThan(0.12);
  });
});

describe("findSpot", () => {
  it("avoids an occupied spot", () => {
    const spot = findSpot([{ x: 0.5, y: 0.5 }], seeded(6));
    expect(Math.hypot(spot.x - 0.5, spot.y - 0.5)).toBeGreaterThan(0.15);
  });
});

describe("nudgeAway", () => {
  it("pushes close neighbours away and leaves far ones alone", () => {
    const list: Placement[] = [
      { id: "near", x: 0.52, y: 0.5, rotate: 0, tape: false, stacked: false },
      { id: "far", x: 0.15, y: 0.2, rotate: 0, tape: false, stacked: false },
    ];
    const out = nudgeAway(list, { x: 0.5, y: 0.5 }, "new");
    expect(out[0].x).toBeGreaterThan(0.52);
    expect(out[1]).toEqual(list[1]);
  });
});
