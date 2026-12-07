"use client";

import { APP_SLUG } from "@/lib/config";

/**
 * Tiny synthesized sound kit (Web Audio, no files). Warm and low: wood
 * knocks, paper thuds, a soft bell. On by default; the host can mute it from the dock.
 */
export type SoundName = "pop" | "thud" | "tick" | "go" | "whoosh" | "boom" | "cheer";

const KEY = `${APP_SLUG}:sound`;
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // ignore
  }
  if (on) unlockAudio();
  listeners.forEach((l) => l());
}

export function subscribeSound(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Browsers only allow audio after a gesture; call from any click/keypress. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null;
  }
}

function noiseBuffer(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(c: AudioContext, freq: number, start: number, dur: number, gain: number, type: OscillatorType = "sine", endFreq?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(c.destination);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(c: AudioContext, start: number, dur: number, gain: number, freq: number, q = 1) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(freq, start);
  f.frequency.exponentialRampToValueAtTime(Math.max(60, freq / 6), start + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(start);
}

export function play(name: SoundName) {
  if (!ctx || ctx.state !== "running" || !soundEnabled()) return;
  const c = ctx;
  const t = c.currentTime + 0.01;
  switch (name) {
    case "pop": // someone joined: a soft wooden knock
      tone(c, 520, t, 0.12, 0.18, "triangle", 300);
      break;
    case "thud": // photo lands on the table
      tone(c, 140, t, 0.18, 0.35, "sine", 60);
      noise(c, t, 0.12, 0.25, 1800);
      break;
    case "tick": // countdown
      tone(c, 880, t, 0.08, 0.12, "triangle");
      break;
    case "go":
      tone(c, 660, t, 0.25, 0.18, "triangle");
      tone(c, 990, t + 0.08, 0.35, 0.14, "sine");
      break;
    case "whoosh": // bomb passed
      noise(c, t, 0.28, 0.18, 3200, 3);
      break;
    case "boom":
      tone(c, 90, t, 0.9, 0.5, "sine", 35);
      noise(c, t, 1.1, 0.5, 900);
      break;
    case "cheer": // a little bell chord
      [523, 659, 784, 1046].forEach((f, i) => tone(c, f, t + i * 0.09, 0.9, 0.12, "sine"));
      break;
  }
}
