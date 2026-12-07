import { timingSafeEqual } from "node:crypto";
import { getServiceSupabase } from "@/lib/supabase/server";
import { WALL_BUCKET } from "@/lib/config";

const BATCH = 200;
/** Keep expired rooms a little longer, so a party that runs late isn't cut off mid-download. */
const GRACE_HOURS = 6;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Daily clean-up (Vercel Cron, see vercel.json): deletes rooms that expired
 * more than GRACE_HOURS ago, their photo files, and (by cascade) their
 * wall_photos rows. Frees the room codes too.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Not allowed." }, { status: 401 });

  const supabase = getServiceSupabase();
  const cutoff = new Date(Date.now() - GRACE_HOURS * 3600_000).toISOString();
  const { data: rooms, error } = await supabase
    .from("rooms")
    .select("id")
    .lt("expires_at", cutoff)
    .order("expires_at")
    .limit(BATCH);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let files = 0;
  const cleared: string[] = [];
  for (const { id } of rooms ?? []) {
    const { data: objects, error: listError } = await supabase.storage.from(WALL_BUCKET).list(id, { limit: 1000 });
    if (listError) continue; // try again tomorrow
    if (objects && objects.length > 0) {
      const { error: rmError } = await supabase.storage.from(WALL_BUCKET).remove(objects.map((o) => `${id}/${o.name}`));
      if (rmError) continue;
      files += objects.length;
    }
    cleared.push(id);
  }

  if (cleared.length > 0) {
    const { error: delError } = await supabase.from("rooms").delete().in("id", cleared);
    if (delError) return Response.json({ error: delError.message, files }, { status: 500 });
  }

  return Response.json({ rooms: cleared.length, files, more: (rooms?.length ?? 0) === BATCH });
}
