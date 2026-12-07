import { describe, expect, it } from "vitest";
import { createFlickDetector } from "./flick";

describe("createFlickDetector", () => {
  it("fires above the threshold and debounces", () => {
    const detect = createFlickDetector({ threshold: 15, debounceMs: 800 });
    expect(detect({ acceleration: { x: 1, y: 2, z: 1 }, t: 0 })).toBeNull();
    expect(detect({ acceleration: { x: 12, y: 12, z: 0 }, t: 100 })?.magnitude).toBeCloseTo(16.97, 1);
    expect(detect({ acceleration: { x: 20, y: 0, z: 0 }, t: 500 })).toBeNull();
    expect(detect({ acceleration: { x: 20, y: 0, z: 0 }, t: 950 })).not.toBeNull();
  });

  it("falls back to gravity-included readings, ignoring steady gravity", () => {
    const detect = createFlickDetector();
    for (let t = 0; t < 1000; t += 16) {
      expect(detect({ accelerationIncludingGravity: { x: 0, y: 9.81, z: 0 }, t })).toBeNull();
    }
    expect(detect({ accelerationIncludingGravity: { x: 0, y: 9.81 + 30, z: 0 }, t: 1100 })).not.toBeNull();
  });

  it("ignores incomplete readings", () => {
    const detect = createFlickDetector();
    expect(detect({ acceleration: { x: null as unknown as number, y: 1, z: 1 }, t: 0 })).toBeNull();
  });
});
