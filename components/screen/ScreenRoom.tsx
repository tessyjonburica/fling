"use client";

import { useEffect, useState } from "react";
import { ControlDock } from "@/components/screen/ControlDock";
import { Lobby } from "@/components/screen/Lobby";
import { RoomMessage } from "@/components/ui/RoomMessage";
import { type Mode } from "@/lib/config";
import type { PresenceMeta } from "@/lib/realtime/events";
import { useRoom } from "@/lib/realtime/useRoom";
import type { Room } from "@/lib/rooms";
import { useHydrated } from "@/lib/use-hydrated";
import { useRoomLookup } from "@/lib/use-room-lookup";

export function ScreenRoom({ code }: { code: string }) {
  const lookup = useRoomLookup(code);
  const hydrated = useHydrated();

  if (lookup.state === "missing")
    return (
      <RoomMessage dark title="This room has gone cold.">
        Rooms last a day. Start a fresh one and get everyone back in.
      </RoomMessage>
    );
  if (lookup.state === "error")
    return (
      <RoomMessage dark title="Lamp's flickering.">
        {lookup.message}
      </RoomMessage>
    );
  if (lookup.state === "loading" || !hydrated) return <div className="night min-h-dvh" />;
  return <LiveScreen room={lookup.room} />;
}

function LiveScreen({ room }: { room: Room }) {
  const [self] = useState<PresenceMeta>(() => ({
    id: `screen-${crypto.randomUUID()}`,
    name: "Big screen",
    team: null,
    device: "screen",
    joinedAt: Date.now(),
  }));
  const [mode] = useState<Mode>(room.mode);
  const { status, players, send, on } = useRoom(room.code, self);

  // The screen is the source of truth: whenever a phone (re)connects and
  // asks, tell it what's going on.
  useEffect(() => on("state:request", () => send("mode:set", { mode })), [on, send, mode]);

  return (
    <div className="night relative min-h-dvh overflow-hidden">
      <Lobby code={room.code} players={players} />
      <ControlDock code={room.code} mode={mode} status={status} />
    </div>
  );
}
