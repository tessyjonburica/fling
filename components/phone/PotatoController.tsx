"use client";

import { AnimatePresence, motion, useAnimate, useReducedMotion, type PanInfo } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MotionPermission } from "@/components/phone/MotionPermission";
import { Doodle } from "@/components/doodles/Doodles";
import { Bomb } from "@/components/ui/Bomb";
import { seatAngle } from "@/lib/game/potato";
import { buzz } from "@/lib/haptics";
import { useMotionPermission } from "@/lib/motion/permission";
import { spring } from "@/lib/motion/springs";
import { useFlick } from "@/lib/motion/useFlick";
import type { PresenceMeta, RoomEventOf, RoomEventPayload, RoomEventType } from "@/lib/realtime/events";

type PotatoEvent = RoomEventOf<"potato:state">;

const THROW_DISTANCE = 90;
const THROW_SPEED = 600;
const RESTORE_MS = 1200;

export function PotatoController({
  self,
  players,
  send,
  on,
  remote = false,
  startHint,
}: {
  remote?: boolean;
  /** Who lights the fuse, e.g. "The host lights the fuse from the big screen." */
  startHint: string;
  self: PresenceMeta;
  players: PresenceMeta[];
  send: <T extends RoomEventType>(type: T, payload: RoomEventPayload<T>) => void;
  on: <T extends RoomEventType>(type: T, handler: (e: RoomEventOf<T>) => void) => () => void;
}) {
  const [game, setGame] = useState<PotatoEvent | null>(null);
  // Bumped every time the bomb lands in this phone's hands, to replay the catch.
  const [catchKey, setCatchKey] = useState(0);
  const [thrown, setThrown] = useState(false);
  const holderRef = useRef<string | null>(null);
  const phaseRef = useRef<string>("waiting");
  const restoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const permission = useMotionPermission();
  const reduced = useReducedMotion();
  const me = self.id;

  useEffect(
    () =>
      on("potato:state", (e) => {
        const wasMine = holderRef.current === me;
        const isMine = e.holder === me;
        if (isMine && !wasMine) {
          setCatchKey((k) => k + 1);
          setThrown(false);
          buzz([30, 40, 30]);
        }
        if (!isMine) setThrown(false);
        if (e.phase === "exploded" && phaseRef.current !== "exploded" && e.out.at(-1) === me) buzz(600);
        holderRef.current = e.holder;
        phaseRef.current = e.phase;
        setGame(e);
      }),
    [on, me],
  );
  useEffect(() => send("state:request", {}), [send]);
  useEffect(
    () => () => {
      if (restoreTimer.current) clearTimeout(restoreTimer.current);
    },
    [],
  );

  const phase = game?.phase ?? "waiting";
  const holding = phase === "live" && game?.holder === me && !thrown;

  const nameOf = useCallback(
    (id: string | null | undefined) => (id ? (players.find((p) => p.id === id)?.name ?? "Someone") : "Someone"),
    [players],
  );

  const throwAt = useCallback(
    async (angle: number, speed: number) => {
      if (!holding) return;
      setThrown(true);
      buzz(15);
      // Tell the screen first; the fly-off animation is just for show.
      send("potato:throw", { angle, speed });
      const dist = 900;
      if (reduced) await animate(scope.current, { opacity: 0 }, { duration: 0.2 });
      else
        await animate(
          scope.current,
          { x: Math.sin(angle) * dist, y: -Math.cos(angle) * dist, rotate: angle > 0 ? 200 : -200, scale: 0.6 },
          { type: "spring", stiffness: 120, damping: 18, velocity: speed / 100 },
        );
      // If the screen didn't take it (cooldown, race), put the bomb back.
      if (restoreTimer.current) clearTimeout(restoreTimer.current);
      restoreTimer.current = setTimeout(() => {
        if (holderRef.current === me && phaseRef.current === "live") {
          setThrown(false);
          setCatchKey((k) => k + 1);
        }
      }, RESTORE_MS);
    },
    [holding, animate, scope, send, me, reduced],
  );

  function onDragEnd(_: unknown, info: PanInfo) {
    const { x: dx, y: dy } = info.offset;
    const { x: vx, y: vy } = info.velocity;
    const speed = Math.hypot(vx, vy);
    const dist = Math.hypot(dx, dy);
    if (dist < THROW_DISTANCE && speed < THROW_SPEED) return;
    // Use the flick direction when it was fast, otherwise where they dragged.
    const angle = speed >= THROW_SPEED ? Math.atan2(vx, -vy) : Math.atan2(dx, -dy);
    void throwAt(angle, speed);
  }

  // A flick of the wrist throws across the table, leaning with the tilt.
  useFlick(holding && permission === "granted", (a) => {
    const angle = Math.atan2(a.x, Math.hypot(a.y, a.z)) * 0.8;
    void throwAt(angle, a.magnitude * 60);
  });

  const seats = game?.seats ?? [];
  const seated = seats.includes(me);
  const isOut = Boolean(game?.out.includes(me));
  const intensity = game?.intensity ?? 0;

  // Where everyone else sits, relative to me: up is across the table.
  const others =
    holding && seated
      ? (game?.alive ?? [])
          .filter((id) => id !== me)
          .map((id) => {
            const rel = seatAngle({ seats }, id) - seatAngle({ seats }, me) - Math.PI;
            return { id, x: Math.sin(rel), y: -Math.cos(rel) };
          })
      : [];

  let body: React.ReactNode;
  let key: string;

  if (phase === "waiting") {
    key = "waiting";
    body = (
      <>
        <Doodle kind="buddy" tone="paper" className="mb-4 w-24" />
        <p className="font-display text-4xl font-semibold leading-tight text-ink">Find a seat.</p>
        <p className="mt-2 text-ink-soft">{startHint} Don&apos;t be holding it when it goes.</p>
        <div className="mx-auto mt-8 max-w-xs">
          <MotionPermission
            reason="So you can flick the bomb away."
            fallback="No motion sensors here, so you'll swipe the bomb away instead."
          />
        </div>
      </>
    );
  } else if (phase === "done") {
    key = "done";
    const won = game?.winner === me;
    body = (
      <>
        <p className="font-display text-6xl font-semibold leading-none text-ink">
          {won ? "You survived!" : `${nameOf(game?.winner)} survived.`}
        </p>
        <p className="mt-3 text-ink-soft">{won ? (remote ? "Take a bow." : "Take a bow. Look up.") : "Next round's yours."}</p>
      </>
    );
  } else if (phase === "exploded") {
    key = "exploded";
    const mine = game?.out.at(-1) === me;
    body = mine ? (
      <>
        <p className="font-display text-6xl font-semibold leading-none text-terracotta">Boom.</p>
        <p className="mt-3 text-xl text-ink">You&apos;re out.</p>
      </>
    ) : (
      <>
        <p className="font-display text-6xl font-semibold leading-none text-ink">Phew.</p>
        <p className="mt-3 text-ink-soft">{nameOf(game?.out.at(-1))} wasn&apos;t so lucky.</p>
      </>
    );
  } else if (!seated && seats.length > 0) {
    key = "bench";
    body = (
      <>
        <p className="font-display text-4xl font-semibold leading-tight text-ink">Next game you&apos;re in.</p>
        <p className="mt-2 text-ink-soft">This one started without you. {remote ? "Follow along here." : "Watch the big screen."}</p>
      </>
    );
  } else if (isOut) {
    key = "out";
    body = (
      <>
        <p className="font-display text-4xl font-semibold leading-tight text-ink">You&apos;re out.</p>
        <p className="mt-2 text-ink-soft">Enjoy the show. {nameOf(game?.holder)} has it now.</p>
      </>
    );
  } else if (holding || (game?.holder === me && thrown)) {
    key = `hold-${catchKey}`;
    body = null;
  } else {
    key = "watch";
    body = (
      <>
        <p className="font-display text-4xl font-semibold leading-tight text-ink">{nameOf(game?.holder)} has it.</p>
        <AnimatePresence>
          {intensity > 0.6 && (
            <motion.p
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={spring.thump}
              className="mt-3 font-hand text-3xl text-terracotta"
            >
              Brace yourself.
            </motion.p>
          )}
        </AnimatePresence>
        <div className="mx-auto mt-10 w-fit opacity-60">
          <Bomb intensity={intensity} size={120} />
        </div>
      </>
    );
  }

  const holdingView = key.startsWith("hold-");

  return (
    <section
      className="relative -mx-5 -mb-6 flex flex-1 flex-col overflow-hidden px-5 pb-6"
      style={holdingView ? { background: `color-mix(in oklab, var(--terracotta) ${Math.round(intensity * 35)}%, var(--paper))` } : undefined}
    >
      {remote && !holdingView && (
        <TableStrip
          ids={phase === "waiting" ? players.map((p) => p.id) : seats}
          out={game?.out ?? []}
          holder={phase === "live" ? (game?.holder ?? null) : null}
          me={me}
          nameOf={nameOf}
        />
      )}
      <AnimatePresence mode="wait">
        {holdingView ? (
          <motion.div key={key} className="flex flex-1 flex-col items-center" exit={{ opacity: 0 }}>
            <p className="pt-3 font-display text-4xl font-semibold text-ink">It&apos;s yours!</p>
            <p className="mt-1 text-base font-medium text-ink">Get rid of it, fast.</p>
            {/* the table, seen from your seat: across is up */}
            <div className="relative my-2 w-full flex-1">
              {others.map((o) => (
                <span
                  key={o.id}
                  className="pointer-events-none absolute max-w-[7rem] -translate-x-1/2 -translate-y-1/2 truncate rounded-full bg-polaroid px-3 py-1 text-base font-semibold text-ink shadow-[var(--shadow-card)]"
                  style={{ left: `${50 + o.x * 38}%`, top: `${50 + o.y * 42}%` }}
                >
                  {nameOf(o.id)}
                </span>
              ))}
              <div className="absolute inset-0 flex items-center justify-center">
                <motion.div
                  initial={{ y: -500, scaleY: 1.3, scaleX: 0.8 }}
                  animate={{ y: 0, scaleY: 1, scaleX: 1 }}
                  transition={spring.drop}
                >
                  <motion.div
                    ref={scope}
                    drag={holding}
                    dragSnapToOrigin
                    dragElastic={0.6}
                    onDragEnd={onDragEnd}
                    whileDrag={{ scale: 1.08 }}
                    className="cursor-grab touch-none select-none active:cursor-grabbing"
                    aria-label="The bomb. Swipe it toward someone."
                    role="img"
                  >
                    <Bomb intensity={intensity} size={200} />
                  </motion.div>
                </motion.div>
              </div>
            </div>
            <p className="pointer-events-none pb-2 text-center text-lg font-medium text-ink">
              Swipe it toward a name{permission === "granted" ? ", or flick your wrist" : ""}.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={key}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            transition={spring.base}
            className="flex flex-1 flex-col items-center justify-center text-center"
          >
            {body}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** No big screen: who's at the table, who has the bomb, who's out. */
function TableStrip({
  ids,
  out,
  holder,
  me,
  nameOf,
}: {
  ids: string[];
  out: string[];
  holder: string | null;
  me: string;
  nameOf: (id: string) => string;
}) {
  if (ids.length === 0) return null;
  return (
    <ul aria-label="At the table" className="flex flex-wrap justify-center gap-2 pt-3">
      {ids.map((id) => {
        const isOut = out.includes(id);
        const hot = holder === id;
        return (
          <motion.li
            key={id}
            layout
            animate={{ scale: hot ? 1.08 : 1 }}
            transition={spring.base}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold shadow-[var(--shadow-sm)] ${
              hot ? "bg-terracotta text-paper" : isOut ? "bg-paper-deep text-ink-soft line-through" : "bg-polaroid text-ink"
            }`}
          >
            {hot && <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-amber" />}
            {id === me ? "You" : nameOf(id)}
            {hot && <span className="sr-only">has the bomb</span>}
          </motion.li>
        );
      })}
    </ul>
  );
}
