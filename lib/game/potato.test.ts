import { describe, expect, it } from "vitest";
import {
  CATCH_COOLDOWN_MS,
  dropMissing,
  EXPLODE_PAUSE_MS,
  MAX_FUSE_MS,
  MIN_FUSE_MS,
  seatAngle,
  startGame,
  targetFor,
  throwPotato,
  tickPotato,
  vagueIntensity,
  type PotatoState,
} from "./potato";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const ids = ["a", "b", "c", "d"];

describe("startGame", () => {
  it("needs two players", () => {
    expect(startGame(["a"], 0).phase).toBe("waiting");
  });
  it("seats everyone, picks a holder, lights a 12–35s fuse", () => {
    for (let i = 0; i < 50; i++) {
      const s = startGame(ids, 1000, seeded(i));
      expect(s.phase).toBe("live");
      expect([...s.seats].sort()).toEqual(ids);
      expect(ids).toContain(s.holder);
      const fuse = s.fuseEndsAt! - 1000;
      expect(fuse).toBeGreaterThanOrEqual(MIN_FUSE_MS);
      expect(fuse).toBeLessThanOrEqual(MAX_FUSE_MS);
    }
  });
});

describe("throwing", () => {
  const base = (): PotatoState => ({ ...startGame(ids, 0, seeded(3)), holder: "a", caughtAt: 0 });

  it("only the holder can throw", () => {
    const s = base();
    const holder = s.holder!;
    const other = s.alive.find((x) => x !== holder)!;
    expect(throwPotato(s, other, { angle: 0 }, 5000)).toBe(s);
  });

  it("respects the catch cooldown", () => {
    const s = base();
    expect(throwPotato(s, "a", { angle: 0 }, CATCH_COOLDOWN_MS - 1)).toBe(s);
    const t = throwPotato(s, "a", { angle: 0 }, CATCH_COOLDOWN_MS + 1);
    expect(t.holder).not.toBe("a");
    // and the catcher can't bounce it straight back
    expect(throwPotato(t, t.holder!, { angle: 0 }, CATCH_COOLDOWN_MS + 100)).toBe(t);
  });

  it("honours an explicit valid target", () => {
    const s = base();
    expect(throwPotato(s, "a", { to: "c", angle: 0 }, 1000).holder).toBe("c");
    expect(throwPotato(s, "a", { to: "a", angle: 0 }, 1000).holder).not.toBe("a");
  });

  it("maps swipe angle to seats: up = across, left/right = neighbours", () => {
    const s: PotatoState = { ...base(), seats: ["a", "b", "c", "d"], alive: ["a", "b", "c", "d"] };
    // a at bottom, b left, c top, d right (screen coords, seats go clockwise from bottom)
    expect(seatAngle(s, "a")).toBeCloseTo(Math.PI / 2);
    expect(targetFor(s, "a", 0)).toBe("c");
    expect(targetFor(s, "a", -Math.PI / 3)).toBe("b");
    expect(targetFor(s, "a", Math.PI / 3)).toBe("d");
  });

  it("falls back to a random other player without an angle", () => {
    const s = base();
    const to = targetFor(s, "a", NaN, seeded(1));
    expect(to).not.toBe("a");
    expect(s.alive).toContain(to);
  });
});

describe("explosions and winner", () => {
  it("explodes on the holder, pauses, then relights", () => {
    let s = startGame(ids, 0, seeded(9));
    const loser = s.holder!;
    s = tickPotato(s, s.fuseEndsAt! - 1);
    expect(s.phase).toBe("live");
    s = tickPotato(s, s.fuseEndsAt!);
    expect(s.phase).toBe("exploded");
    expect(s.out).toEqual([loser]);
    expect(s.alive).not.toContain(loser);
    const at = s.explodedAt!;
    expect(tickPotato(s, at + EXPLODE_PAUSE_MS - 1).phase).toBe("exploded");
    s = tickPotato(s, at + EXPLODE_PAUSE_MS, seeded(2));
    expect(s.phase).toBe("live");
    expect(s.alive).toContain(s.holder);
  });

  it("plays down to one winner", () => {
    let s = startGame(ids, 0, seeded(4));
    let now = 0;
    while (s.phase !== "done" && now < 10 * 60_000) {
      now += 500;
      s = tickPotato(s, now, seeded(now));
    }
    expect(s.phase).toBe("done");
    expect(s.out).toHaveLength(3);
    expect(ids).toContain(s.winner);
    expect(s.out).not.toContain(s.winner);
  });
});

describe("dropMissing", () => {
  it("hands the bomb on when the holder leaves", () => {
    const s = { ...startGame(ids, 0, seeded(5)), holder: "b" };
    const next = dropMissing(s, new Set(["a", "c", "d"]), 100, seeded(1));
    expect(next.alive).toEqual(s.alive.filter((x) => x !== "b"));
    expect(next.holder).not.toBe("b");
  });
  it("ends the game when one is left", () => {
    const s = startGame(["a", "b"], 0, seeded(6));
    const next = dropMissing(s, new Set(["a"]), 100);
    expect(next.phase).toBe("done");
    expect(next.winner).toBe("a");
  });
});

describe("vagueIntensity", () => {
  it("stays between 0 and 0.95 and rises over time", () => {
    const s = startGame(ids, 0, seeded(7));
    const early = vagueIntensity(s, 1000, () => 0.5);
    const late = vagueIntensity(s, 30000, () => 0.5);
    expect(early).toBeLessThan(late);
    expect(vagueIntensity(s, 10 ** 9, () => 1)).toBeLessThanOrEqual(0.95);
    expect(vagueIntensity({ ...s, phase: "waiting" }, 1000)).toBe(0);
  });
});
