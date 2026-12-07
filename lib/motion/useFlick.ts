"use client";

import { useEffect, useRef } from "react";
import { createFlickDetector, type FlickOptions, type Vec3 } from "./flick";

/** Calls `onFlick` when the phone is flicked. Only listens while `enabled`. */
export function useFlick(
  enabled: boolean,
  onFlick: (a: Vec3 & { magnitude: number }) => void,
  options?: FlickOptions,
) {
  const cb = useRef(onFlick);
  useEffect(() => {
    cb.current = onFlick;
  });
  const threshold = options?.threshold;
  const debounceMs = options?.debounceMs;

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !("DeviceMotionEvent" in window)) return;
    const detect = createFlickDetector({ threshold, debounceMs });
    const handler = (e: DeviceMotionEvent) => {
      const hit = detect({
        acceleration: e.acceleration,
        accelerationIncludingGravity: e.accelerationIncludingGravity,
        t: e.timeStamp,
      });
      if (hit) cb.current(hit);
    };
    window.addEventListener("devicemotion", handler);
    return () => window.removeEventListener("devicemotion", handler);
  }, [enabled, threshold, debounceMs]);
}
