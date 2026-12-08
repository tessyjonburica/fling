"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { PaperButton } from "@/components/ui/PaperButton";
import { PaperConfetti } from "@/components/ui/PaperConfetti";
import { DoodleLayer } from "@/components/doodles/Doodles";
import { Rope } from "@/components/ui/Rope";
import { TEAM_COLORS, TEAM_LABELS } from "@/lib/config";
import { addShakes, initialShake, startRound, tick, type ShakeState } from "@/lib/game/shake";
import { spring } from "@/lib/motion/springs";
import type { PresenceMeta, RoomEventOf, RoomEventPayload, Team } from "@/lib/realtime/events";

type On = <T extends "shake:tick">(type: T, handler: (e: RoomEventOf<T>) => void) => () => void;
type Send = (type: "shake:state", payload: RoomEventPayload<"shake:state">) => void;

const TICK_MS = 100;
const BROADCAST_MS = 150;

export function publicShakeState(s: ShakeState): RoomEventPayload<"shake:state"> {
  return {
    phase: s.phase,
    ropePos: s.ropePos,
    scores: s.scores,
    countdownEndsAt: s.countdownEndsAt,
    endsAt: s.endsAt,
    intensity: s.intensity,
    winner: s.winner,
  };
}

/** Screen-authoritative Shake Battle loop. */
export function useShakeGame(on: On, send: Send, players: PresenceMeta[], active: boolean) {
  const [state, setState] = useState<ShakeState>(initialShake);
  const ref = useRef(state);
  const playersRef = useRef(players);
  useEffect(() => {
    playersRef.current = players;
  });

  const commit = useCallback(
    (next: ShakeState, broadcast: boolean) => {
      ref.current = next;
      setState(next);
      if (broadcast) send("shake:state", publicShakeState(next));
    },
    [send],
  );

  // Validated intents from phones.
  useEffect(
    () =>
      on("shake:tick", (e) => {
        const player = playersRef.current.find((p) => p.id === e.from);
        if (!active || !player || player.team !== e.team) return;
        ref.current = addShakes(ref.current, e.team, e.from, e.count, Date.now());
      }),
    [on, active],
  );

  // Game clock.
  useEffect(() => {
    if (!active) return;
    let lastSent = 0;
    const id = setInterval(() => {
      const now = Date.now();
      const sizes = {
        a: playersRef.current.filter((p) => p.team === "a").length,
        b: playersRef.current.filter((p) => p.team === "b").length,
      };
      const prev = ref.current;
      const next = tick(prev, now, sizes);
      const phaseChanged = next.phase !== prev.phase;
      const due = (next.phase === "live" || next.phase === "countdown") && now - lastSent >= BROADCAST_MS;
      if (phaseChanged || due) lastSent = now;
      commit(next, phaseChanged || due);
    }, TICK_MS);
    return () => {
      clearInterval(id);
      // Leaving the mode resets the game.
      commit(initialShake(), false);
    };
  }, [active, commit]);

  const start = useCallback(() => commit(startRound(ref.current, Date.now()), true), [commit]);
  const current = useCallback(() => publicShakeState(ref.current), []);

  return { state, start, current };
}

export function ShakeBattle({
  state,
  players,
  onStart,
  canStart,
}: {
  state: ShakeState;
  players: PresenceMeta[];
  onStart: () => void;
  canStart: boolean;
}) {
  const teamA = players.filter((p) => p.team === "a");
  const teamB = players.filter((p) => p.team === "b");
  const undecided = players.filter((p) => !p.team).length;
  const now = state.lastTick ?? 0;
  const countdown = state.phase === "countdown" && state.countdownEndsAt ? Math.max(1, Math.ceil((state.countdownEndsAt - now) / 1000)) : null;
  const secondsLeft = state.phase === "live" && state.endsAt ? Math.max(0, Math.ceil((state.endsAt - now) / 1000)) : null;
  const ropePos = state.phase === "done" && state.winner ? (state.winner === "a" ? -1 : 1) : state.ropePos;
  const ready = teamA.length > 0 && teamB.length > 0;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      {/* team-tinted halves */}
      <div aria-hidden className="absolute inset-0 flex">
        <div className="flex-1 bg-gradient-to-r from-terracotta/25 to-transparent" />
        <div className="flex-1 bg-gradient-to-l from-sage/30 to-transparent" />
      </div>

      <DoodleLayer
        spots={[
          { kind: state.phase === "ready" ? "buddy" : "buddyCheer", className: "bottom-[5%] left-[6%] w-[clamp(80px,7.5vw,150px)]" },
          { kind: state.phase === "ready" ? "buddy" : "buddyCheer", className: "bottom-[5%] right-[6%] w-[clamp(80px,7.5vw,150px)]", flip: true },
          { kind: "scribbles", className: "bottom-[8%] left-[20%] w-[clamp(70px,6vw,120px)] opacity-60" },
        ]}
      />
      <header className="relative z-10 flex items-start justify-between px-6 pt-6 lg:px-12 lg:pt-10">
        <TeamColumn team="a" members={teamA} score={state.scores.a} />
        <div className="text-center">
          <p className="font-display text-2xl font-semibold text-paper lg:text-3xl">Shake Battle</p>
          <p className="font-display tabular mt-1 text-5xl font-semibold text-paper lg:text-7xl">
            {secondsLeft !== null ? `0:${String(secondsLeft).padStart(2, "0")}` : state.phase === "done" ? "0:00" : "0:30"}
          </p>
        </div>
        <TeamColumn team="b" members={teamB} score={state.scores.b} align="right" />
      </header>

      <div className="relative z-10 flex flex-1 items-center">
        <Rope pos={ropePos} intensity={state.intensity} snapped={state.phase === "done"} />
      </div>

      <div className="relative z-10 flex min-h-[180px] flex-col items-center justify-start pb-24 text-center">
        {state.phase === "ready" && (
          <>
            <p className="text-xl text-paper/90 lg:text-2xl">
              {ready
                ? "Phones in hand. Shake it like you mean it."
                : "Pick a side on your phone. Both teams need someone."}
              {undecided > 0 && ` (${undecided} still choosing)`}
            </p>
            {canStart && (
              <PaperButton size="lg" className="mt-6" onClick={onStart} disabled={!ready}>
                Start round
              </PaperButton>
            )}
          </>
        )}
        {state.phase === "live" && <p className="font-display text-3xl font-semibold text-paper lg:text-4xl">Shake!</p>}
        {state.phase === "done" && canStart && (
          <PaperButton size="lg" className="mt-2" onClick={onStart} disabled={!ready}>
            Play again
          </PaperButton>
        )}
      </div>

      {/* 3-2-1 */}
      <AnimatePresence>
        {countdown !== null && (
          <motion.div
            key={countdown}
            initial={{ scale: 2.4, opacity: 0, rotate: -8 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={spring.thump}
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          >
            <span className="font-display tabular text-[38vh] font-semibold leading-none text-paper drop-shadow-[0_12px_30px_rgba(0,0,0,.5)]">
              {countdown}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* winner */}
      <AnimatePresence>
        {state.phase === "done" && (
          <motion.div
            key="win"
            initial={{ y: -60, opacity: 0, scale: 1.2 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ ...spring.thump, delay: 0.25 }}
            className="pointer-events-none absolute inset-x-0 top-[26%] z-20 text-center"
          >
            <span
              className="font-display inline-block rotate-[-2deg] bg-polaroid px-10 py-5 text-6xl font-semibold tracking-tight shadow-[var(--shadow-lift)] lg:text-8xl"
              style={{ color: state.winner ? TEAM_COLORS[state.winner] : "var(--ink)" }}
            >
              {state.winner ? `${TEAM_LABELS[state.winner]} wins!` : "Dead heat!"}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
      {state.phase === "done" && state.winner && <PaperConfetti />}
    </div>
  );
}

function TeamColumn({
  team,
  members,
  score,
  align = "left",
}: {
  team: Team;
  members: PresenceMeta[];
  score: number;
  align?: "left" | "right";
}) {
  return (
    <section className={`w-[30%] ${align === "right" ? "text-right" : ""}`}>
      <h2 className="font-display text-3xl font-semibold lg:text-5xl" style={{ color: TEAM_COLORS[team] }}>
        {TEAM_LABELS[team]}
      </h2>
      <p className="font-display tabular text-3xl text-paper lg:text-4xl">
        {score} <span className="font-sans text-base font-medium text-paper/75 lg:text-lg">shakes</span>
      </p>
      <ul className={`mt-3 flex flex-wrap gap-2 ${align === "right" ? "justify-end" : ""}`}>
        <AnimatePresence>
          {members.map((m) => (
            <motion.li
              key={m.id}
              layout
              initial={{ y: -30, opacity: 0, rotate: align === "right" ? 6 : -6 }}
              animate={{ y: 0, opacity: 1, rotate: align === "right" ? 2 : -2 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={spring.drop}
              className="rounded-sm bg-polaroid px-3 py-1 text-base font-semibold text-ink shadow-[var(--shadow-card)] lg:text-xl"
            >
              {m.name}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
