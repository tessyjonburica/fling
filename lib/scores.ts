import { z } from "zod";
import { MAX_NAME_LENGTH } from "@/lib/config";

/**
 * The room scoreboard: one point per round won. Shake Battle gives a point to
 * everyone on the winning team, Hot Potato to the last one standing.
 * Points are stored per room in Supabase (room_scores) and pushed to every
 * device with a `scores:state` broadcast after each round.
 */
export const SCORED_GAMES = ["shake", "potato"] as const;
export type ScoredGame = (typeof SCORED_GAMES)[number];

export const scoreRowSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(40),
  points: z.number().int().min(0),
  shake: z.number().int().min(0),
  potato: z.number().int().min(0),
});
export type ScoreRow = z.infer<typeof scoreRowSchema>;

/** At most this many rows travel in a broadcast or show on the big screen. */
export const MAX_SCORE_ROWS = 50;

export const winnerSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
});
export type Winner = z.infer<typeof winnerSchema>;

export const recordRoundSchema = z.object({
  roundId: z.uuid(),
  game: z.enum(SCORED_GAMES),
  winners: z.array(winnerSchema).min(1).max(MAX_SCORE_ROWS),
});
export type RecordRound = z.infer<typeof recordRoundSchema>;

/** Row shape returned by get_room_scores / the scores table. */
export type DbScoreRow = {
  player_id: string;
  player_name: string;
  points: number;
  shake_wins: number;
  potato_wins: number;
};

export const fromDb = (r: DbScoreRow): ScoreRow => ({
  id: r.player_id,
  name: r.player_name,
  points: r.points,
  shake: r.shake_wins,
  potato: r.potato_wins,
});

/** Best first; ties share a place ("1, 1, 3"). Players with no points are left out. */
export function standings(rows: ScoreRow[]): (ScoreRow & { place: number })[] {
  const sorted = rows.filter((r) => r.points > 0).sort((a, b) => b.points - a.points);
  let place = 0;
  return sorted.map((r, i) => {
    if (i === 0 || r.points !== sorted[i - 1].points) place = i + 1;
    return { ...r, place };
  });
}
