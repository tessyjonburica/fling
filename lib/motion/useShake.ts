"use client";

import { useEffect, useRef } from "react";
import { createShakeDetector } from "./shake";

/** Calls `onShake` for each detected shake while `enabled`. */
export function useShake(enabled: boolean, onShake: () => void) {
  const cb = useRef(onShake);
  useEffect(() => {
    cb.current = onShake;
  });
  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !("DeviceMotionEvent" in window)) return;
    const detect = createShakeDetector();
    const handler = (e: DeviceMotionEvent) => {
      if (detect({ acceleration: e.acceleration, accelerationIncludingGravity: e.accelerationIncludingGravity, t: e.timeStamp }))
        cb.current();
    };
    window.addEventListener("devicemotion", handler);
    return () => window.removeEventListener("devicemotion", handler);
  }, [enabled]);
}
