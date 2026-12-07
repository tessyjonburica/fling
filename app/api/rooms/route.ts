import { hashHostSecret, newHostSecret } from "@/lib/host-secret";
import { generateRoomCode } from "@/lib/room-code";
import { getServiceSupabase } from "@/lib/supabase/server";

const UNIQUE_VIOLATION = "23505";
const MAX_ATTEMPTS = 8;

/**
 * Create a room. Returns the code plus a host secret; the big screen keeps
 * the secret and sends it with later host-only actions (mode switch, reset).
 */
export async function POST() {
  let supabase;
  try {
    supabase = getServiceSupabase();
  } catch {
    return Response.json({ error: "Server isn't configured yet." }, { status: 500 });
  }

  const hostSecret = newHostSecret();
  const host_secret_hash = hashHostSecret(hostSecret);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const code = generateRoomCode();
    const { error } = await supabase.from("rooms").insert({ code, host_secret_hash });
    if (!error) return Response.json({ code, hostSecret }, { status: 201 });
    if (error.code !== UNIQUE_VIOLATION) {
      console.error("create room failed", error);
      return Response.json({ error: "Couldn't start a room." }, { status: 500 });
    }
  }
  return Response.json({ error: "All the codes are busy. Try again." }, { status: 503 });
}
