"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePotatoGame } from "@/components/screen/PotatoSpectator";
import { useShakeGame } from "@/components/screen/ShakeBattle";
import { type Mode } from "@/lib/config";
import type { PresenceMeta, RoomEventOf, RoomEventPayload, RoomEventType } from "@/lib/realtime/events";
import { recordRound, setRoomMode } from "@/lib/rooms";
import type { ScoredGame, Winner } from "@/lib/scores";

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

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  }, []);

  // Scoreboard: when a round ends with a winner, give each winner a point,
  // save it, and tell every device. Only the device running the room does
  // this, once per round (on the change into "done").
  const latest = useRef({ enabled, hostSecret, players, shake: shake.state, potato: potato.view, nameOf: potato.nameOf });
  useEffect(() => {
    latest.current = { enabled, hostSecret, players, shake: shake.state, potato: potato.view, nameOf: potato.nameOf };
  });
  const score = useCallback(
    async (game: ScoredGame, winners: Winner[]) => {
      const secret = latest.current.hostSecret;
      if (!latest.current.enabled || !secret || winners.length === 0) return;
      const round = { roundId: crypto.randomUUID(), game, winners };
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const rows = await recordRound(code, round, secret);
          send("scores:state", { rows });
          return;
        } catch {
          await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
        }
      }
      flash("Couldn't save that score");
    },
    [code, send, flash],
  );

  const shakePhase = shake.state.phase;
  const lastShake = useRef(shakePhase);
  useEffect(() => {
    const was = lastShake.current;
    lastShake.current = shakePhase;
    if (was === "done" || shakePhase !== "done") return;
    const { shake: s, players: list } = latest.current;
    if (!s.winner) return;
    void score(
      "shake",
      list.filter((p) => p.team === s.winner).map((p) => ({ id: p.id, name: p.name })),
    );
  }, [shakePhase, score]);

  const potatoPhase = potato.view.phase;
  const lastPotato = useRef(potatoPhase);
  useEffect(() => {
    const was = lastPotato.current;
    lastPotato.current = potatoPhase;
    if (was === "done" || potatoPhase !== "done") return;
    const { potato: v, nameOf } = latest.current;
    if (!v.winner) return;
    void score("potato", [{ id: v.winner, name: nameOf(v.winner) }]);
  }, [potatoPhase, score]);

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
        flash(e instanceof Error ? e.message : "Couldn't switch games");
      }
    },
    [enabled, hostSecret, mode, setMode, send, code, remote, flash],
  );

  return { shake, potato, switchMode, notice };
}
