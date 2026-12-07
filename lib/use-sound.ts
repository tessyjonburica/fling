"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { play, soundEnabled, subscribeSound, unlockAudio, type SoundName } from "@/lib/sound";

export function useSoundEnabled() {
  return useSyncExternalStore(subscribeSound, soundEnabled, () => false);
}

/** Unlocks audio on the first gesture anywhere on the page. */
export function useAudioUnlock() {
  useEffect(() => {
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, unlockAudio, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, unlockAudio));
  }, []);
}

/** Plays `pick(prev, next)` whenever `value` changes (not on first render). */
export function useSoundOnChange<T>(value: T, pick: (prev: T, next: T) => SoundName | null) {
  const prev = useRef(value);
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  });
  useEffect(() => {
    if (Object.is(prev.current, value)) return;
    const name = pickRef.current(prev.current, value);
    prev.current = value;
    if (name) play(name);
  }, [value]);
}
