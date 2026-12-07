import { describe, expect, it } from "vitest";
import { createShakeDetector } from "./shake";

const sample = (m: number, t: number) => ({ acceleration: { x: m, y: 0, z: 0 }, t });

describe("createShakeDetector", () => {
  it("counts one shake per peak", () => {
    const d = createShakeDetector();
    const hits = [0, 5, 14, 18, 14, 4, 0].map((m, i) => d(sample(m, i * 30)));
    expect(hits.filter(Boolean)).toHaveLength(1);
  });

  it("respects the refractory period", () => {
    const d = createShakeDetector({ refractoryMs: 120 });
    expect(d(sample(20, 0))).toBe(true);
    expect(d(sample(0, 40))).toBe(false);
    expect(d(sample(20, 80))).toBe(false); // too soon
    expect(d(sample(0, 120))).toBe(false);
    expect(d(sample(20, 200))).toBe(true);
  });

  it("caps at 12 per second", () => {
    const d = createShakeDetector({ refractoryMs: 0 });
    let n = 0;
    for (let t = 0; t < 1000; t += 20) {
      if (d(sample(t % 40 === 0 ? 25 : 0, t))) n++;
    }
    expect(n).toBe(12);
  });
});
