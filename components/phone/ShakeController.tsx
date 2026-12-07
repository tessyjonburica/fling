"use client";

import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MotionPermission } from "@/components/phone/MotionPermission";
import { TEAM_COLORS, TEAM_LABELS } from "@/lib/config";
import { suggestTeam } from "@/lib/game/shake";
import { buzz } from "@/lib/haptics";
import { useMotionPermission } from "@/lib/motion/permission";
import { spring } from "@/lib/motion/springs";
import { useShake } from "@/lib/motion/useShake";
import type { PresenceMeta, RoomEventOf, RoomEventPayload, RoomEventType, Team } from "@/lib/realtime/events";

const BATCH_MS = 150;
const MAX_PER_BATCH = 5;
const TAP_CAP_PER_SEC = 12;

type ShakeView = RoomEventOf<"shake:state"> & { countdownLeft: number | null };

export function ShakeController({
  self,
  players,
  onTeam,
  send,
  on,
}: {
  self: PresenceMeta;
  players: PresenceMeta[];
  onTeam: (team: Team) => void;
  send: <T extends RoomEventType>(type: T, payload: RoomEventPayload<T>) => void;
  on: <T extends RoomEventType>(type: T, handler: (e: RoomEventOf<T>) => void) => () => void;
}) {
  const [game, setGame] = useState<ShakeView | null>(null);
  const [mine, setMine] = useState(0);
  const [rate, setRate] = useState(0);
  const pending = useRef(0);
  const recent = useRef<number[]>([]);
  const phaseRef = useRef<string>("ready");
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const permission = useMotionPermission();
  const reduced = useReducedMotion();
  const team = self.team;
  const phase = game?.phase ?? "ready";
  const live = phase === "live";

  useEffect(
    () =>
      on("shake:state", (e) => {
        // A new round: reset this phone's count.
        if (e.phase === "countdown" && phaseRef.current !== "countdown") {
          setMine(0);
          pending.current = 0;
          recent.current = [];
        }
        phaseRef.current = e.phase;
        // Seconds left as of when the screen sent it (it re-sends every 150ms).
        const countdownLeft =
          e.phase === "countdown" && e.countdownEndsAt ? Math.max(1, Math.ceil((e.countdownEndsAt - e.ts) / 1000)) : null;
        setGame({ ...e, countdownLeft });
      }),
    [on],
  );
  // Ask for the current round in case we mounted after it was sent.
  useEffect(() => send("state:request", {}), [send]);

  const registerShake = useCallback(() => {
    if (!live || !team) return;
    const now = performance.now();
    recent.current = recent.current.filter((t) => now - t < 1000);
    if (recent.current.length >= TAP_CAP_PER_SEC) return;
    recent.current.push(now);
    pending.current += 1;
    setMine((m) => m + 1);
    if (!reduced) void animate(scope.current, { x: [0, -7, 6, -3, 0], rotate: [0, -0.6, 0.5, 0] }, { duration: 0.2 });
    buzz(8);
  }, [live, team, animate, scope, reduced]);

  useShake(live && permission === "granted", registerShake);

  // Send batched ticks, never one per shake.
  useEffect(() => {
    if (!live || !team) return;
    const id = setInterval(() => {
      const now = performance.now();
      setRate(recent.current.filter((t) => now - t < 1000).length);
      if (pending.current <= 0) return;
      const count = Math.min(MAX_PER_BATCH, pending.current);
      pending.current -= count;
      send("shake:tick", { team, count });
    }, BATCH_MS);
    return () => clearInterval(id);
  }, [live, team, send]);

  if (!team) {
    const sizes = {
      a: players.filter((p) => p.team === "a").length,
      b: players.filter((p) => p.team === "b").length,
    };
    const suggested = suggestTeam(sizes);
    return (
      <section className="flex flex-1 flex-col">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-ink">Pick a side.</h1>
        <p className="mt-1 text-ink-soft">Two teams, one rope.</p>
        <div className="mt-6 grid flex-1 grid-rows-2 gap-4">
          {(["a", "b"] as const).map((t) => (
            <motion.button
              key={t}
              type="button"
              onClick={() => onTeam(t)}
              whileTap={{ scale: 0.97 }}
              transition={spring.press}
              className="relative flex flex-col items-start justify-end rounded-[var(--radius-card)] border-b-[6px] border-black/25 p-6 text-left text-paper shadow-[var(--shadow-card)]"
              style={{ background: TEAM_COLORS[t] }}
            >
              {t === suggested && (
                <span className="absolute right-4 top-4 rotate-[3deg] bg-polaroid px-2 py-0.5 font-hand text-xl text-ink">
                  they need you
                </span>
              )}
              <span className="font-display text-4xl font-semibold">{TEAM_LABELS[t]}</span>
              <span className="text-base font-medium text-paper">
                {sizes[t]} {sizes[t] === 1 ? "player" : "players"}
              </span>
            </motion.button>
          ))}
        </div>
      </section>
    );
  }

  const countdown = phase === "countdown" ? (game?.countdownLeft ?? null) : null;
  const won = phase === "done" && game?.winner === team;
  const tapFallback = permission !== "granted";

  return (
    <motion.section
      ref={scope}
      className="-mx-5 -mb-6 flex flex-1 flex-col px-5 pb-6 text-paper"
      style={{ background: TEAM_COLORS[team] }}
    >
      <div className="flex items-center justify-between pt-2">
        <span className="font-display text-2xl font-semibold">{TEAM_LABELS[team]}</span>
        <span className="font-display tabular text-3xl font-semibold" aria-label="Your shakes">
          {mine}
        </span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <AnimatePresence mode="wait">
          {phase === "ready" && (
            <motion.div key="ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full">
              <p className="font-display text-4xl font-semibold leading-tight">Get a grip.</p>
              <p className="mt-2 text-lg text-paper">The host starts the round from the big screen.</p>
              <div className="mx-auto mt-8 max-w-xs rounded-[var(--radius-card)] bg-polaroid/95 p-2">
                <MotionPermission reason="So your shakes count. Otherwise you'll tap." fallback="No motion sensors here, so you'll tap instead. Tap fast." />
              </div>
              <button
                type="button"
                onClick={() => onTeam(team === "a" ? "b" : "a")}
                className="mt-6 text-base font-medium text-paper underline underline-offset-4"
              >
                Switch to {TEAM_LABELS[team === "a" ? "b" : "a"]}
              </button>
            </motion.div>
          )}
          {countdown !== null && (
            <motion.p
              key={`c${countdown}`}
              initial={{ scale: 2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={spring.thump}
              className="font-display tabular text-[11rem] font-semibold leading-none"
            >
              {countdown}
            </motion.p>
          )}
          {live && (
            <motion.div key="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full">
              <p className="font-display text-4xl font-semibold leading-tight">Shake it like you mean it.</p>
              {/* meter */}
              <div className="mx-auto mt-8 h-6 w-full max-w-xs overflow-hidden rounded-full bg-black/20">
                <motion.div
                  className="h-full rounded-full bg-polaroid"
                  animate={{ width: `${Math.min(100, (rate / TAP_CAP_PER_SEC) * 100)}%` }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              </div>
              {tapFallback && (
                <motion.button
                  type="button"
                  onPointerDown={registerShake}
                  whileTap={{ scale: 0.94 }}
                  transition={spring.press}
                  className="mt-8 h-48 w-48 select-none rounded-full border-b-8 border-black/25 bg-polaroid font-display text-3xl font-semibold text-ink shadow-[var(--shadow-lift)]"
                  style={{ touchAction: "manipulation" }}
                >
                  Tap!
                </motion.button>
              )}
            </motion.div>
          )}
          {phase === "done" && (
            <motion.div
              key="done"
              initial={{ y: -40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={spring.thump}
            >
              <p className="font-display text-6xl font-semibold leading-none">
                {game?.winner ? (won ? "You won!" : "So close.") : "Dead heat."}
              </p>
              <p className="mt-3 text-lg text-paper">{mine} shakes from you. Look up.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
