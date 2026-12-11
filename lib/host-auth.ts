import "server-only";
import { hostSecretMatches } from "@/lib/host-secret";
import { isValidRoomCode } from "@/lib/room-code";
import { getServiceSupabase } from "@/lib/supabase/server";

type HostCheck = { ok: true; id: string } | { ok: false; response: Response };

/** Finds the live room and checks the `x-host-secret` header against it. */
export async function authorizeHost(code: string, secret: string | null): Promise<HostCheck> {
  if (!isValidRoomCode(code) || !secret) {
    return { ok: false, response: Response.json({ error: "Bad request" }, { status: 400 }) };
  }
  const { data: room } = await getServiceSupabase()
    .from("rooms")
    .select("id, host_secret_hash, expires_at")
    .eq("code", code)
    .maybeSingle();
  if (!room || new Date(room.expires_at) < new Date()) {
    return { ok: false, response: Response.json({ error: "Room not found" }, { status: 404 }) };
  }
  if (!hostSecretMatches(secret, room.host_secret_hash)) {
    return { ok: false, response: Response.json({ error: "Not the host" }, { status: 403 }) };
  }
  return { ok: true, id: room.id };
}
