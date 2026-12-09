"use client";

import { useCallback, useEffect, useState } from "react";
import { usePotatoGame } from "@/components/screen/PotatoSpectator";
import { useShakeGame } from "@/components/screen/ShakeBattle";
import { type Mode } from "@/lib/config";
import type { PresenceMeta, RoomEventOf, RoomEventPayload, RoomEventType } from "@/lib/realtime/events";
import { setRoomMode } from "@/lib/rooms";

type Send = <T extends RoomEventType>(type: T, payload: RoomEventPayload<T>) => void;
type On = <T extends RoomEventType>(type: T, handler: (e: RoomEventOf<T>) => void) => () => void;

/**
 * Everything the device that runs the room does: the game loops, answering
 * phones that (re)connect, and switching modes. The big screen always runs it.
 * In a phones-only room the host's phone runs it, alongside playing.
 */
export function useHostEngine({
  code,
  mode,
  setMode,
  on,
  send,
  players,
  hostSecret,
  enabled,
  remote,
}: {
  code: string;
  mode: Mode;
  setMode: (mode: Mode) => void;
  on: On;
  send: Send;
  players: PresenceMeta[];
  hostSecret: string | null;
  enabled: boolean;
  remote: boolean;
}) {
  const shake = useShakeGame(on, send, players, enabled && mode === "shake");
  const potato = usePotatoGame(on, send, players, enabled && mode === "potato");
  const [notice, setNotice] = useState<string | null>(null);

  // This device is the source of truth: whenever a phone (re)connects and
  // asks, tell it what's going on.
  const currentShake = shake.current;
  const currentPotato = potato.current;
  useEffect(() => {
    if (!enabled) return;
    return on("state:request", () => {
      send("mode:set", { mode, remote });
      if (mode === "shake") send("shake:state", currentShake());
      if (mode === "potato") send("potato:state", currentPotato());
    });
  }, [enabled, on, send, mode, remote, currentShake, currentPotato]);

  const switchMode = useCallback(
    async (next: Mode) => {
      if (!enabled || !hostSecret || next === mode) return;
      const prev = mode;
      setMode(next);
      send("mode:set", { mode: next, remote });
      try {
        await setRoomMode(code, next, hostSecret);
      } catch (e) {
        setMode(prev);
        send("mode:set", { mode: prev, remote });
        setNotice(e instanceof Error ? e.message : "Couldn't switch games");
        setTimeout(() => setNotice(null), 4000);
      }
    },
    [enabled, hostSecret, mode, setMode, send, code, remote],
  );

  return { shake, potato, switchMode, notice };
}
