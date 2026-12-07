"use client";

import { useSyncExternalStore } from "react";

export type MotionPermission = "unsupported" | "needs-tap" | "granted" | "denied";

type IOSMotion = typeof DeviceMotionEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

let state: MotionPermission | null = null;
const listeners = new Set<() => void>();

function initial(): MotionPermission {
  if (typeof window === "undefined" || !("DeviceMotionEvent" in window) || !window.isSecureContext) {
    return "unsupported";
  }
  return typeof (DeviceMotionEvent as IOSMotion).requestPermission === "function" ? "needs-tap" : "granted";
}

function get(): MotionPermission {
  if (state === null) state = initial();
  return state;
}

function set(next: MotionPermission) {
  state = next;
  listeners.forEach((l) => l());
}

/** Must be called from a tap (iOS rule). */
export async function requestMotionPermission(): Promise<MotionPermission> {
  const request = (DeviceMotionEvent as IOSMotion).requestPermission;
  if (!request) return get();
  try {
    set((await request()) === "granted" ? "granted" : "denied");
  } catch {
    set("denied");
  }
  return get();
}

export function useMotionPermission(): MotionPermission {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    get,
    () => "unsupported",
  );
}
