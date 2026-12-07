/**
 * Hot Potato: pure, screen-authoritative game state. The real fuse time
 * lives only here (on the screen); phones get a vague intensity.
 */
export const MIN_FUSE_MS = 12000;
export const MAX_FUSE_MS = 35000;
export const CATCH_COOLDOWN_MS = 600;
export const EXPLODE_PAUSE_MS = 3500;

export type PotatoPhase = "waiting" | "live" | "exploded" | "done";
type Rand = () => number;

export type PotatoState = {
  phase: PotatoPhase;
  /** Seat order around the table (fixed for the whole game). */
  seats: string[];
  alive: string[];
  out: string[];
  holder: string | null;
  /** Secret. Never broadcast. */
  fuseStartedAt?: number;
  fuseEndsAt?: number;
  caughtAt?: number;
  explodedAt?: number;
  /** For the spectator arc animation. */
  lastThrow?: { from: string; to: string; at: number };
  winner: string | null;
};

export const initialPotato = (): PotatoState => ({
  phase: "waiting",
  seats: [],
  alive: [],
  out: [],
  holder: null,
  winner: null,
});

const pick = <T,>(list: T[], rand: Rand): T => list[Math.floor(rand() * list.length) % list.length];

function shuffle<T>(list: T[], rand: Rand): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const fuseLength = (rand: Rand) => MIN_FUSE_MS + rand() * (MAX_FUSE_MS - MIN_FUSE_MS);

function lightFuse(s: PotatoState, now: number, rand: Rand): PotatoState {
  return {
    ...s,
    phase: "live",
    holder: pick(s.alive, rand),
    fuseStartedAt: now,
    fuseEndsAt: now + fuseLength(rand),
    caughtAt: now,
    explodedAt: undefined,
    lastThrow: undefined,
  };
}

export function startGame(players: string[], now: number, rand: Rand = Math.random): PotatoState {
  const unique = [...new Set(players)];
  if (unique.length < 2) return initialPotato();
  const seats = shuffle(unique, rand);
  return lightFuse({ ...initialPotato(), seats, alive: seats }, now, rand);
}

/** Seat angle (radians, screen coords: 0 = right, π/2 = bottom) for each seat. */
export function seatAngle(s: Pick<PotatoState, "seats">, id: string): number {
  const i = s.seats.indexOf(id);
  const n = Math.max(1, s.seats.length);
  return Math.PI / 2 + (i / n) * Math.PI * 2;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Pick who a throw goes to. `angle` is the swipe direction on the holder's
 * phone (0 = straight up/away, +π/2 = right). The holder faces the middle of
 * the table, so "up" means across the table.
 */
export function targetFor(s: PotatoState, from: string, angle: number, rand: Rand = Math.random): string | null {
  const others = s.alive.filter((id) => id !== from);
  if (others.length === 0) return null;
  if (!Number.isFinite(angle)) return pick(others, rand);
  const th = seatAngle(s, from);
  const dir = th + Math.PI + angle;
  const hx = Math.cos(th);
  const hy = Math.sin(th);
  let best = others[0];
  let bestDiff = Infinity;
  for (const id of others) {
    const t = seatAngle(s, id);
    const bearing = Math.atan2(Math.sin(t) - hy, Math.cos(t) - hx);
    const diff = Math.abs(wrap(bearing - dir));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = id;
    }
  }
  return best;
}

export function throwPotato(
  s: PotatoState,
  from: string,
  intent: { to?: string; angle: number },
  now: number,
  rand: Rand = Math.random,
): PotatoState {
  if (s.phase !== "live" || s.holder !== from) return s;
  if (s.caughtAt !== undefined && now - s.caughtAt < CATCH_COOLDOWN_MS) return s;
  const to =
    intent.to && intent.to !== from && s.alive.includes(intent.to) ? intent.to : targetFor(s, from, intent.angle, rand);
  if (!to) return s;
  return { ...s, holder: to, caughtAt: now, lastThrow: { from, to, at: now } };
}

/** Advance time: explode when the fuse runs out, then next round or winner. */
export function tickPotato(s: PotatoState, now: number, rand: Rand = Math.random): PotatoState {
  if (s.phase === "live" && s.fuseEndsAt !== undefined && now >= s.fuseEndsAt && s.holder) {
    const loser = s.holder;
    return {
      ...s,
      phase: "exploded",
      alive: s.alive.filter((id) => id !== loser),
      out: [...s.out, loser],
      explodedAt: now,
    };
  }
  if (s.phase === "exploded" && s.explodedAt !== undefined && now - s.explodedAt >= EXPLODE_PAUSE_MS) {
    if (s.alive.length <= 1) return { ...s, phase: "done", holder: null, winner: s.alive[0] ?? null };
    return lightFuse(s, now, rand);
  }
  return s;
}

/** Players who left mid-game are dropped; a missing holder hands the bomb on. */
export function dropMissing(s: PotatoState, present: Set<string>, now: number, rand: Rand = Math.random): PotatoState {
  if (s.phase === "waiting" || s.phase === "done") return s;
  const alive = s.alive.filter((id) => present.has(id));
  if (alive.length === s.alive.length) return s;
  let next: PotatoState = { ...s, alive };
  if (alive.length <= 1) return { ...next, phase: "done", holder: null, winner: alive[0] ?? null };
  if (next.phase === "live" && next.holder && !present.has(next.holder)) {
    next = { ...next, holder: pick(alive, rand), caughtAt: now };
  }
  return next;
}

/**
 * A deliberately vague 0–1 "how close is it" for phones: rises with the
 * fuse but is smeared and capped so it can't be used to time a throw.
 */
export function vagueIntensity(s: PotatoState, now: number, rand: Rand = Math.random): number {
  if (s.phase !== "live" || s.fuseStartedAt === undefined || s.fuseEndsAt === undefined) return 0;
  // Measured against the longest possible fuse, so a short fuse still feels calm-ish.
  const elapsed = (now - s.fuseStartedAt) / MAX_FUSE_MS;
  const noisy = elapsed + (rand() - 0.5) * 0.15;
  return Math.round(Math.min(0.95, Math.max(0, noisy)) * 20) / 20;
}
