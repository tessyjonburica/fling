/**
 * Pure flick detection so it can be unit tested without a phone.
 * Prefers `acceleration` (gravity removed by the OS); falls back to
 * `accelerationIncludingGravity` minus a low-pass gravity estimate.
 */
export type Vec3 = { x: number; y: number; z: number };
type Loose = { x?: number | null; y?: number | null; z?: number | null };
export type MotionSample = {
  acceleration?: Loose | null;
  accelerationIncludingGravity?: Loose | null;
  t: number;
};

export type FlickOptions = { threshold?: number; debounceMs?: number; lowPass?: number };

const full = (v?: Loose | null): v is Vec3 =>
  !!v && typeof v.x === "number" && typeof v.y === "number" && typeof v.z === "number";

export function linearAcceleration() {
  let gravity: Vec3 | null = null;
  return (s: MotionSample, k = 0.8): Vec3 | null => {
    if (full(s.acceleration)) return s.acceleration;
    const g = s.accelerationIncludingGravity;
    if (!full(g)) return null;
    gravity = gravity
      ? { x: k * gravity.x + (1 - k) * g.x, y: k * gravity.y + (1 - k) * g.y, z: k * gravity.z + (1 - k) * g.z }
      : { ...g };
    return { x: g.x - gravity.x, y: g.y - gravity.y, z: g.z - gravity.z };
  };
}

export function createFlickDetector({ threshold = 15, debounceMs = 800, lowPass = 0.8 }: FlickOptions = {}) {
  const linear = linearAcceleration();
  let last = -Infinity;
  return (s: MotionSample): (Vec3 & { magnitude: number }) | null => {
    const a = linear(s, lowPass);
    if (!a) return null;
    const magnitude = Math.hypot(a.x, a.y, a.z);
    if (magnitude <= threshold || s.t - last < debounceMs) return null;
    last = s.t;
    return { ...a, magnitude };
  };
}
