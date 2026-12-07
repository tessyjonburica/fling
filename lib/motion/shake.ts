import { linearAcceleration, type MotionSample } from "./flick";

export type ShakeOptions = { threshold?: number; refractoryMs?: number; maxPerSec?: number };

/**
 * Counts shake peaks: linear acceleration rising above ~12 m/s², with a
 * 120ms refractory period and a hard cap of ~12 shakes per second.
 * Returns true when a sample counts as a new shake.
 */
export function createShakeDetector({ threshold = 12, refractoryMs = 120, maxPerSec = 12 }: ShakeOptions = {}) {
  const linear = linearAcceleration();
  let above = false;
  let last = -Infinity;
  const window: number[] = [];
  return (s: MotionSample): boolean => {
    const a = linear(s, 0.85);
    if (!a) return false;
    const mag = Math.hypot(a.x, a.y, a.z);
    // Hysteresis: a peak starts above `threshold` and ends below 70% of it.
    const wasAbove = above;
    above = wasAbove ? mag > threshold * 0.7 : mag > threshold;
    const rising = above && !wasAbove;
    if (!rising || s.t - last < refractoryMs) return false;
    while (window.length && s.t - window[0] >= 1000) window.shift();
    if (window.length >= maxPerSec) return false;
    window.push(s.t);
    last = s.t;
    return true;
  };
}
