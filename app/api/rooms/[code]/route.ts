import { z } from "zod";
import { authorizeHost } from "@/lib/host-auth";
import { modeSchema } from "@/lib/realtime/events";
import { getServiceSupabase } from "@/lib/supabase/server";

const bodySchema = z.object({ mode: modeSchema });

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
