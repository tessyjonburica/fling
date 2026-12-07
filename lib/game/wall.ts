/**
 * Photo Wall layout: a loose "table of photos", not a grid. Pure functions so
 * they're easy to test. Positions are normalised (0–1) centres on the board.
 */
export type Placement = {
  id: string;
  x: number;
  y: number;
  rotate: number;
  tape: boolean;
  /** Older photos get pushed into a pile in the corner once the table is full. */
  stacked: boolean;
};

export const MAX_ON_TABLE = 16;
const CANDIDATES = 28;
const ASPECT = 16 / 9; // board is roughly a TV; stretch x so distances feel even
const BOUNDS = { x0: 0.12, x1: 0.88, y0: 0.18, y1: 0.82 };
const NUDGE_RADIUS = 0.16;
const NUDGE_STRENGTH = 0.035;

type Rand = () => number;

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot((a.x - b.x) * ASPECT, a.y - b.y);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Best-of-N sampling: pick the candidate furthest from everything on the table. */
export function findSpot(table: Pick<Placement, "x" | "y">[], rand: Rand = Math.random) {
  let best = { x: 0.5, y: 0.5 };
  let bestScore = -1;
  for (let i = 0; i < CANDIDATES; i++) {
    const c = {
      x: BOUNDS.x0 + rand() * (BOUNDS.x1 - BOUNDS.x0),
      y: BOUNDS.y0 + rand() * (BOUNDS.y1 - BOUNDS.y0),
    };
    const score = table.length ? Math.min(...table.map((p) => dist(p, c))) : rand();
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/** Nudge photos near (x, y) a little further away, like a landing photo would. */
export function nudgeAway(list: Placement[], at: { x: number; y: number }, skipId: string): Placement[] {
  return list.map((p) => {
    if (p.id === skipId || p.stacked) return p;
    const d = dist(p, at);
    if (d === 0 || d > NUDGE_RADIUS) return p;
    const push = NUDGE_STRENGTH * (1 - d / NUDGE_RADIUS);
    const dx = ((p.x - at.x) * ASPECT) / d;
    const dy = (p.y - at.y) / d;
    return {
      ...p,
      x: clamp(p.x + (dx * push) / ASPECT, BOUNDS.x0, BOUNDS.x1),
      y: clamp(p.y + dy * push, BOUNDS.y0, BOUNDS.y1),
    };
  });
}

/** Add a photo: find a spot, nudge neighbours, and stack the oldest if full. */
export function placePhoto(
  list: Placement[],
  id: string,
  rand: Rand = Math.random,
  maxOnTable = MAX_ON_TABLE,
): Placement[] {
  if (list.some((p) => p.id === id)) return list;
  const table = list.filter((p) => !p.stacked);
  const spot = findSpot(table, rand);
  const placed: Placement = {
    id,
    ...spot,
    rotate: Math.round((rand() * 12 - 6) * 10) / 10,
    tape: rand() < 0.4,
    stacked: false,
  };
  let next = nudgeAway([...list, placed], spot, id);
  let onTable = table.length + 1;
  next = next.map((p) => {
    if (onTable > maxOnTable && !p.stacked && p.id !== id) {
      onTable--;
      return { ...p, stacked: true };
    }
    return p;
  });
  return next;
}
