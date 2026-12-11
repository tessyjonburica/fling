import { describe, expect, it } from "vitest";
import { recordRoundSchema, standings, type ScoreRow } from "./scores";

const row = (id: string, points: number): ScoreRow => ({ id, name: id, points, shake: points, potato: 0 });

describe("standings", () => {
  it("sorts best first and shares places on ties", () => {
    const out = standings([row("a", 1), row("b", 3), row("c", 3), row("d", 0)]);
    expect(out.map((r) => [r.id, r.place])).toEqual([
      ["b", 1],
      ["c", 1],
      ["a", 3],
    ]);
  });

  it("is empty before anyone scores", () => {
    expect(standings([row("a", 0)])).toEqual([]);
  });
});

describe("recordRoundSchema", () => {
  it("needs a round id and at least one winner", () => {
    expect(recordRoundSchema.safeParse({ roundId: "x", game: "shake", winners: [] }).success).toBe(false);
    expect(
      recordRoundSchema.safeParse({
        roundId: "6f1c8e2a-3b4d-4e5f-8a9b-0c1d2e3f4a5b",
        game: "potato",
        winners: [{ id: "p1", name: "Ada" }],
      }).success,
    ).toBe(true);
  });
});
