/**
 * Shake Battle: pure, screen-authoritative game state. The screen calls
 * `tick` on an interval and `addShakes` for each validated shake:tick.
 */
import type { Team } from "@/lib/realtime/events";

export const COUNTDOWN_MS = 3000;
export const ROUND_MS = 30000;
/** Anti-cheat-ish: most shakes one device can score per second. */
export const MAX_SHAKES_PER_SEC = 12;
/** Rope units per second for each shake/sec/player of difference. */
const PULL = 0.014; // a lone max-rate shaker vs nobody wins in ~6s
/** Rate is measured over this window. */
const RATE_WINDOW_MS = 1000;

export type ShakePhase = "ready" | "countdown" | "live" | "done";

export type ShakeState = {
  phase: ShakePhase;
  /** -1 = fully on team A's side, +1 = team B's. */
  ropePos: number;
  scores: Record<Team, number>;
  countdownEndsAt?: number;
  endsAt?: number;
  winner: Team | null;
  /** 0–1, how hard everyone is shaking right now (rope wobble). */
  intensity: number;
  /** recent accepted shakes: [time, team, player, count] */
  recent: { t: number; team: Team; from: string; n: number }[];
  lastTick?: number;
};

export const initialShake = (): ShakeState => ({
  phase: "ready",
  ropePos: 0,
  scores: { a: 0, b: 0 },
  winner: null,
  intensity: 0,
  recent: [],
});

export function startRound(_s: ShakeState, now: number): ShakeState {
  return { ...initialShake(), phase: "countdown", countdownEndsAt: now + COUNTDOWN_MS, lastTick: now };
}

/** Accept a batch of shakes, capped per player per second. Ignored unless live. */
export function addShakes(s: ShakeState, team: Team, from: string, count: number, now: number): ShakeState {
  if (s.phase !== "live" || count <= 0) return s;
  const recentFromPlayer = s.recent
    .filter((r) => r.from === from && now - r.t < 1000)
    .reduce((sum, r) => sum + r.n, 0);
  const n = Math.min(count, Math.max(0, MAX_SHAKES_PER_SEC - recentFromPlayer));
  if (n === 0) return s;
  return {
    ...s,
    scores: { ...s.scores, [team]: s.scores[team] + n },
    recent: [...s.recent, { t: now, team, from, n }],
  };
}

function rate(s: ShakeState, team: Team, now: number) {
  return s.recent.filter((r) => r.team === team && now - r.t < RATE_WINDOW_MS).reduce((sum, r) => sum + r.n, 0);
}

/**
 * Advance time. Team sizes normalise the pull so 2 players can beat 5 if
 * they shake harder per person.
 */
export function tick(s: ShakeState, now: number, sizes: Record<Team, number>): ShakeState {
  const dt = Math.min(0.5, Math.max(0, (now - (s.lastTick ?? now)) / 1000));
  const recent = s.recent.filter((r) => now - r.t < RATE_WINDOW_MS);
  let next: ShakeState = { ...s, recent, lastTick: now };

  if (s.phase === "countdown" && s.countdownEndsAt !== undefined && now >= s.countdownEndsAt) {
    return { ...next, phase: "live", endsAt: now + ROUND_MS };
  }
  if (s.phase !== "live") return { ...next, intensity: next.intensity * 0.85 };

  const rA = rate(next, "a", now) / Math.max(1, sizes.a);
  const rB = rate(next, "b", now) / Math.max(1, sizes.b);
  const ropePos = Math.max(-1, Math.min(1, s.ropePos + (rB - rA) * PULL * dt));
  const intensity = Math.min(1, (rA + rB) / (MAX_SHAKES_PER_SEC * 1.2));
  next = { ...next, ropePos, intensity };

  const pulledOver = Math.abs(ropePos) >= 1;
  const timeUp = s.endsAt !== undefined && now >= s.endsAt;
  if (pulledOver || timeUp) {
    return { ...next, phase: "done", winner: decideWinner(next), endsAt: s.endsAt, intensity: 0 };
  }
  return next;
}

export function decideWinner(s: Pick<ShakeState, "ropePos" | "scores">): Team | null {
  if (s.ropePos < -0.001) return "a";
  if (s.ropePos > 0.001) return "b";
  if (s.scores.a !== s.scores.b) return s.scores.a > s.scores.b ? "a" : "b";
  return null;
}

/** Suggest a team for a newcomer: the smaller side, A on ties. */
export function suggestTeam(sizes: Record<Team, number>): Team {
  return sizes.b < sizes.a ? "b" : "a";
}
