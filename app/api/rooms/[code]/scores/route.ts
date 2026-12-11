import { authorizeHost } from "@/lib/host-auth";
import { fromDb, MAX_SCORE_ROWS, recordRoundSchema, type DbScoreRow } from "@/lib/scores";
import { getServiceSupabase } from "@/lib/supabase/server";

/**
 * Host-only: a round finished, give each winner a point. Safe to retry: the
 * round id makes a repeat a no-op. Returns the room's standings.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/rooms/[code]/scores">) {
  const { code } = await params;
  const parsed = recordRoundSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const host = await authorizeHost(code, request.headers.get("x-host-secret"));
  if (!host.ok) return host.response;

  const supabase = getServiceSupabase();
  const { roundId, game, winners } = parsed.data;
  const { error } = await supabase.rpc("record_round", {
    p_room_id: host.id,
    p_round_id: roundId,
    p_game: game,
    p_winners: winners,
  });
  if (error) {
    console.error("record round failed", error);
    return Response.json({ error: "Couldn't save the score" }, { status: 500 });
  }

  const { data, error: readError } = await supabase
    .from("room_scores")
    .select("player_id, player_name, points, shake_wins, potato_wins")
    .eq("room_id", host.id)
    .order("points", { ascending: false })
    .order("updated_at", { ascending: true })
    .limit(MAX_SCORE_ROWS);
  if (readError) return Response.json({ error: "Couldn't read the scores" }, { status: 500 });
  return Response.json({ scores: (data as DbScoreRow[]).map(fromDb) });
}
