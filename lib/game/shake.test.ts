import { describe, expect, it } from "vitest";
import {
  addShakes,
  COUNTDOWN_MS,
  decideWinner,
  initialShake,
  MAX_SHAKES_PER_SEC,
  ROUND_MS,
  startRound,
  suggestTeam,
  tick,
  type ShakeState,
} from "./shake";

const sizes = { a: 1, b: 1 };

function live(now = 0): ShakeState {
  return tick(startRound(initialShake(), now), now + COUNTDOWN_MS, sizes);
}

describe("shake round flow", () => {
  it("counts down then goes live for 30s", () => {
    const s = startRound(initialShake(), 1000);
    expect(s.phase).toBe("countdown");
    expect(tick(s, 2000, sizes).phase).toBe("countdown");
    const l = tick(s, 1000 + COUNTDOWN_MS, sizes);
    expect(l.phase).toBe("live");
    expect(l.endsAt).toBe(1000 + COUNTDOWN_MS + ROUND_MS);
  });

  it("ignores shakes outside the live phase", () => {
    const s = startRound(initialShake(), 0);
    expect(addShakes(s, "a", "p1", 3, 100)).toBe(s);
  });

  it("ends when time runs out with the rope-side winner", () => {
    let s = live(0);
    const t0 = COUNTDOWN_MS;
    for (let t = t0; t < t0 + 2000; t += 150) {
      s = addShakes(s, "b", "p2", 2, t);
      s = tick(s, t, sizes);
    }
    expect(s.ropePos).toBeGreaterThan(0);
    s = tick(s, t0 + ROUND_MS + 1, sizes);
    expect(s.phase).toBe("done");
    expect(s.winner).toBe("b");
  });

  it("ends early when the rope is pulled all the way over", () => {
    let s = live(0);
    let t = COUNTDOWN_MS;
    while (s.phase === "live" && t < COUNTDOWN_MS + ROUND_MS) {
      s = addShakes(s, "a", "p1", 2, t);
      s = tick(s, t, sizes);
      t += 150;
    }
    expect(s.phase).toBe("done");
    expect(s.winner).toBe("a");
    expect(s.ropePos).toBe(-1);
    expect(t).toBeLessThan(COUNTDOWN_MS + ROUND_MS);
  });
});

describe("anti-cheat cap", () => {
  it("caps each device at 12 shakes per second", () => {
    let s = live(0);
    const t = COUNTDOWN_MS + 10;
    for (let i = 0; i < 10; i++) s = addShakes(s, "a", "cheater", 5, t + i * 50);
    expect(s.scores.a).toBe(MAX_SHAKES_PER_SEC);
    s = addShakes(s, "a", "cheater", 5, t + 1200);
    expect(s.scores.a).toBe(MAX_SHAKES_PER_SEC + 5);
  });

  it("caps per device, not per team", () => {
    let s = live(0);
    const t = COUNTDOWN_MS + 10;
    s = addShakes(s, "a", "p1", 5, t);
    s = addShakes(s, "a", "p2", 5, t);
    expect(s.scores.a).toBe(10);
  });
});

describe("fairness", () => {
  it("normalises by team size", () => {
    let s = live(0);
    // two players on A shaking 1/tick each vs one player on B shaking 2/tick: equal per person... B per person is higher
    for (let t = COUNTDOWN_MS; t < COUNTDOWN_MS + 3000; t += 150) {
      s = addShakes(s, "a", "a1", 1, t);
      s = addShakes(s, "a", "a2", 1, t);
      s = addShakes(s, "b", "b1", 2, t);
      s = tick(s, t, { a: 2, b: 1 });
    }
    expect(s.ropePos).toBeGreaterThan(0);
  });
});

describe("helpers", () => {
  it("decides ties by score", () => {
    expect(decideWinner({ ropePos: 0, scores: { a: 3, b: 5 } })).toBe("b");
    expect(decideWinner({ ropePos: 0, scores: { a: 3, b: 3 } })).toBeNull();
  });
  it("suggests the smaller team", () => {
    expect(suggestTeam({ a: 3, b: 1 })).toBe("b");
    expect(suggestTeam({ a: 2, b: 2 })).toBe("a");
  });
});
