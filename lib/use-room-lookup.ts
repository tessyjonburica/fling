"use client";

import { useEffect, useState } from "react";
import { isValidRoomCode } from "@/lib/room-code";
import { fetchRoom, type Room } from "@/lib/rooms";
import { SupabaseConfigError } from "@/lib/supabase/client";

export type RoomLookup =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "error"; message: string }
  | { state: "ready"; room: Room };

/** Checks the room exists (and hasn't expired) before connecting to it. */
export function useRoomLookup(code: string): RoomLookup {
  const valid = isValidRoomCode(code);
  const [result, setResult] = useState<{ code: string; lookup: RoomLookup } | null>(null);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    fetchRoom(code)
      .then((room) => {
        if (!cancelled)
          setResult({ code, lookup: room ? { state: "ready", room } : { state: "missing" } });
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        const message =
          e instanceof SupabaseConfigError ? e.message : "Check your connection and try again.";
        setResult({ code, lookup: { state: "error", message } });
      });
    return () => {
      cancelled = true;
    };
  }, [code, valid]);

  if (!valid) return { state: "missing" };
  if (!result || result.code !== code) return { state: "loading" };
  return result.lookup;
}
