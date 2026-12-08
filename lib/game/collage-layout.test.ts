import { describe, expect, it } from "vitest";
import { frameAspect, gentleTilt, layoutCollage } from "./collage-layout";

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

describe("layoutCollage", () => {
  const mixed = [1.33, 0.46, 0.75, 1.78, 1, 0.56, 1.5, 0.8, 1.2, 0.46, 1.78, 1, 0.75, 1.33, 0.6, 1.1, 0.9, 1.6];

  it("fits every photo inside the area without overlaps", () => {
    for (const n of [1, 3, 7, 12, 18]) {
      const { boxes, usedHeight } = layoutCollage(mixed.slice(0, n).map((aspect) => ({ aspect })), 2400, 1100);
      expect(boxes).toHaveLength(n);
      expect(usedHeight).toBeLessThanOrEqual(1100 + 0.01);
      for (const b of boxes) {
        expect(b.x).toBeGreaterThanOrEqual(-0.01);
        expect(b.x + b.w).toBeLessThanOrEqual(2400.01);
        expect(b.y + b.h).toBeLessThanOrEqual(1100.01);
      }
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i], boxes[j])).toBe(false);
    }
  });

  it("keeps each photo's shape", () => {
    const { boxes } = layoutCollage([{ aspect: 0.5 }, { aspect: 2 }], 2000, 1000);
    for (const b of boxes) expect(b.imgW / b.imgH).toBeCloseTo(b.index === 0 ? 0.5 : 2, 5);
  });

  it("makes photos bigger when there are fewer", () => {
    const few = layoutCollage(mixed.slice(0, 4).map((aspect) => ({ aspect })), 2400, 1100).boxes[0].h;
    const many = layoutCollage(mixed.slice(0, 18).map((aspect) => ({ aspect })), 2400, 1100).boxes[0].h;
    expect(few).toBeGreaterThan(many * 1.5);
  });

  it("frame aspect grows with image aspect", () => {
    expect(frameAspect(2)).toBeGreaterThan(frameAspect(1));
  });
});

describe("gentleTilt", () => {
  it("is small, stable, and flat for text", () => {
    expect(Math.abs(gentleTilt("abc", false))).toBeLessThanOrEqual(1.5);
    expect(gentleTilt("abc", false)).toBe(gentleTilt("abc", false));
    expect(gentleTilt("abc", true)).toBe(0);
  });
});

describe("layoutMasonry / bestLayout", () => {
  it("fits without overlaps", async () => {
    const { layoutMasonry } = await import("./collage-layout");
    const items = [0.46, 1.33, 0.56, 1.78, 0.75, 1, 0.46, 1.5].map((aspect) => ({ aspect }));
    const { boxes, usedHeight } = layoutMasonry(items, 2400, 1600);
    expect(usedHeight).toBeLessThanOrEqual(1600.01);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i], boxes[j])).toBe(false);
  });
  it("prefers columns when there are tall screenshots", async () => {
    const { bestLayout, layoutCollage } = await import("./collage-layout");
    const items = [0.46, 1.33, 0.46, 1.78, 0.5, 1.33].map((aspect) => ({ aspect }));
    const best = bestLayout(items, 2400, 1200);
    const rows = layoutCollage(items, 2400, 1200);
    expect(Math.min(...best.boxes.map((b) => b.imgW))).toBeGreaterThanOrEqual(Math.min(...rows.boxes.map((b) => b.imgW)));
  });
});

describe("layoutMasonry when even one row is too tall", () => {
  it("shrinks to fit the height", async () => {
    const { layoutMasonry } = await import("./collage-layout");
    const { boxes, usedHeight } = layoutMasonry([0.46, 1.33, 0.75, 1.5].map((aspect) => ({ aspect })), 1300, 420);
    expect(usedHeight).toBeLessThanOrEqual(420.01);
    for (const b of boxes) expect(b.y + b.h).toBeLessThanOrEqual(420.01);
  });
});
