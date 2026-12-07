import { z } from "zod";
import { hostSecretMatches } from "@/lib/host-secret";
import { modeSchema } from "@/lib/realtime/events";
import { isValidRoomCode } from "@/lib/room-code";
import { getServiceSupabase } from "@/lib/supabase/server";

const bodySchema = z.object({ mode: modeSchema });

/** Host-only: switch the room's mode. Authorised by the `x-host-secret` header. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/rooms/[code]">) {
  const { code } = await params;
  const secret = request.headers.get("x-host-secret");
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!isValidRoomCode(code) || !secret || !parsed.success) {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  const supabase = getServiceSupabase();
  const { data: room } = await supabase
    .from("rooms")
    .select("id, host_secret_hash, expires_at")
    .eq("code", code)
    .maybeSingle();
  if (!room || new Date(room.expires_at) < new Date()) {
    return Response.json({ error: "Room not found" }, { status: 404 });
  }
  if (!hostSecretMatches(secret, room.host_secret_hash)) {
    return Response.json({ error: "Not the host" }, { status: 403 });
  }

  const { error } = await supabase.from("rooms").update({ mode: parsed.data.mode }).eq("id", room.id);
  if (error) return Response.json({ error: "Couldn't switch modes" }, { status: 500 });
  return Response.json({ mode: parsed.data.mode });
}
