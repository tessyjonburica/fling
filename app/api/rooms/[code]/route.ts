import { z } from "zod";
import { hostSecretMatches } from "@/lib/host-secret";
import { modeSchema } from "@/lib/realtime/events";
import { isValidRoomCode } from "@/lib/room-code";
import { getServiceSupabase } from "@/lib/supabase/server";

const bodySchema = z.object({ mode: modeSchema });

type HostCheck = { ok: true; id: string } | { ok: false; response: Response };

/** Finds the live room and checks the `x-host-secret` header against it. */
async function authorizeHost(code: string, secret: string | null): Promise<HostCheck> {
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

/** Host-only: switch the room's mode. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/rooms/[code]">) {
  const { code } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const host = await authorizeHost(code, request.headers.get("x-host-secret"));
  if (!host.ok) return host.response;

  const { error } = await getServiceSupabase().from("rooms").update({ mode: parsed.data.mode }).eq("id", host.id);
  if (error) return Response.json({ error: "Couldn't switch modes" }, { status: 500 });
  return Response.json({ mode: parsed.data.mode });
}

/**
 * Host-only: end the room for everyone. The room expires now, so get_room
 * stops finding it; the daily clean-up deletes it and its photos later.
 */
export async function DELETE(request: Request, { params }: RouteContext<"/api/rooms/[code]">) {
  const { code } = await params;
  const host = await authorizeHost(code, request.headers.get("x-host-secret"));
  if (!host.ok) return host.response;

  const { error } = await getServiceSupabase()
    .from("rooms")
    .update({ expires_at: new Date().toISOString() })
    .eq("id", host.id);
  if (error) return Response.json({ error: "Couldn't end the room" }, { status: 500 });
  return Response.json({ ended: true });
}
