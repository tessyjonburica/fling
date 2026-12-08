"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Doodle, DoodleLayer } from "@/components/doodles/Doodles";
import { Bomb } from "@/components/ui/Bomb";
import { PaperButton } from "@/components/ui/PaperButton";
import { PaperConfetti } from "@/components/ui/PaperConfetti";
import {
  dropMissing,
  initialPotato,
  seatAngle,
  startGame,
  throwPotato,
  tickPotato,
  vagueIntensity,
  type PotatoState,
} from "@/lib/game/potato";
import { spring } from "@/lib/motion/springs";
import type { PresenceMeta, RoomEventOf, RoomEventPayload } from "@/lib/realtime/events";

type On = <T extends "potato:throw">(type: T, handler: (e: RoomEventOf<T>) => void) => () => void;
type Send = (type: "potato:state", payload: RoomEventPayload<"potato:state">) => void;

const TICK_MS = 200;
const HEARTBEAT_MS = 700;

export type PotatoView = PotatoState & { intensity: number };

/** Screen-authoritative Hot Potato loop. The real fuse never leaves here. */
export function usePotatoGame(on: On, send: Send, players: PresenceMeta[], active: boolean) {
  const [view, setView] = useState<PotatoView>({ ...initialPotato(), intensity: 0 });
  const ref = useRef<PotatoState>(initialPotato());
  const playersRef = useRef(players);
  const names = useRef(new Map<string, string>());
  useEffect(() => {
    playersRef.current = players;
    for (const p of players) names.current.set(p.id, p.name);
  });

  const publish = useCallback(
    (s: PotatoState, broadcast = true) => {
      ref.current = s;
      const intensity = vagueIntensity(s, Date.now());
      setView({ ...s, intensity });
      if (broadcast)
        send("potato:state", {
          phase: s.phase,
          holder: s.holder,
          seats: s.seats,
          alive: s.alive,
          out: s.out,
          intensity,
          winner: s.winner,
        });
    },
    [send],
  );

  useEffect(
    () =>
      on("potato:throw", (e) => {
        if (!active) return;
        const next = throwPotato(ref.current, e.from, { to: e.to, angle: e.angle }, Date.now());
        // Rejected throws still get a reply so the phone puts the bomb back.
        publish(next);
      }),
    [on, active, publish],
  );

  useEffect(() => {
    if (!active) return;
    let lastBeat = 0;
    const id = setInterval(() => {
      const now = Date.now();
      const present = new Set(playersRef.current.map((p) => p.id));
      const prev = ref.current;
      const next = tickPotato(dropMissing(prev, present, now), now);
      if (next !== prev || (next.phase === "live" && now - lastBeat > HEARTBEAT_MS)) {
        lastBeat = now;
        publish(next);
      }
    }, TICK_MS);
    return () => {
      clearInterval(id);
      publish(initialPotato(), false);
    };
  }, [active, publish]);

  const start = useCallback(() => publish(startGame(playersRef.current.map((p) => p.id), Date.now())), [publish]);
  const current = useCallback(() => {
    const s = ref.current;
    return {
      phase: s.phase,
      holder: s.holder,
      seats: s.seats,
      alive: s.alive,
      out: s.out,
      intensity: vagueIntensity(s, Date.now()),
      winner: s.winner,
    };
  }, []);
  const nameOf = useCallback((id: string | null) => (id ? (names.current.get(id) ?? "Someone") : ""), []);

  return { view, start, current, nameOf };
}

const SEAT_COLORS = ["var(--amber)", "var(--sage)", "var(--terracotta)", "var(--wood)", "var(--paper-deep)", "#B98D5F"];

/** Position on the table ellipse, as % of the stage. */
function seatPos(s: Pick<PotatoState, "seats">, id: string, inset = 1) {
  const a = seatAngle(s, id);
  return { x: 50 + Math.cos(a) * 46 * inset, y: 50 + Math.sin(a) * 46 * inset };
}

export function PotatoSpectator({
  view,
  players,
  nameOf,
  onStart,
  canStart,
}: {
  view: PotatoView;
  players: PresenceMeta[];
  nameOf: (id: string | null) => string;
  onStart: () => void;
  canStart: boolean;
}) {
  // Before a game, preview the table with whoever's here.
  const seatsView = view.phase === "waiting" ? { seats: players.map((p) => p.id) } : view;
  const seated = view.phase === "waiting" ? players.map((p) => p.id) : view.alive;
  const holder = view.holder;
  const lastOut = view.out.at(-1) ?? null;
  const exploded = view.phase === "exploded";
  const burstAt = exploded && lastOut ? seatPos(view, lastOut) : null;

  const winnerSeat = view.winner ? Math.max(0, view.seats.indexOf(view.winner)) : 0;

  return (
    <div className="relative flex h-dvh min-h-[560px] flex-col overflow-hidden">
      <header className="relative z-10 shrink-0 px-6 pt-5 text-center lg:pt-8">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-paper/75 lg:text-base">Hot Potato</p>
        <p className="font-display mt-1 text-3xl font-semibold leading-tight text-paper lg:text-5xl">
          {view.phase === "waiting" &&
            (players.length < 2 ? "Waiting for one more player…" : "Everyone round the table.")}
          {view.phase === "live" && holder && (
            <>
              <span className="text-amber">{nameOf(holder)}</span> has it. Pass it on!
            </>
          )}
          {exploded && lastOut && (
            <>
              Boom! <span className="text-terracotta">{nameOf(lastOut)}</span> is out.
            </>
          )}
          {view.phase === "done" && "Last one standing."}
        </p>
        {view.phase === "waiting" && (
          <p className="mt-2 text-lg text-paper/80 lg:text-xl">
            Don&apos;t be holding the bomb when it goes off. Swipe it to someone else on your phone.
          </p>
        )}
        {view.phase === "waiting" && canStart && (
          <div className="mt-4 flex flex-col items-center">
            <PaperButton size="lg" onClick={onStart} disabled={players.length < 2} className="shadow-[var(--shadow-lift)]">
              Light the fuse
            </PaperButton>
            {players.length < 2 && <p className="mt-2 text-base text-paper/75">Needs at least two players</p>}
          </div>
        )}
      </header>

      <DoodleLayer
        spots={[
          { kind: "lamp", className: "left-[2%] top-[18%] w-[clamp(70px,6.5vw,124px)]" },
          { kind: "plant", className: "right-[2.5%] top-[20%] w-[clamp(70px,6.5vw,124px)]" },
        ]}
      />
      {/* stage: seats sit inside an inset box so name tags never hit the header or the shelf */}
      <motion.div
        className="relative min-h-0 flex-1"
        animate={exploded ? { x: [0, -18, 16, -10, 8, -4, 0], y: [0, 10, -8, 6, -3, 0] } : { x: 0, y: 0 }}
        transition={{ duration: 0.55 }}
      >
        <div className="absolute inset-x-[110px] inset-y-[max(48px,7vh)] lg:inset-x-[160px]">
          {/* coffee table */}
          <div
            className="absolute left-1/2 top-1/2 h-[58%] w-[58%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-[10px] border-[#5E3D22] shadow-[var(--shadow-lift)]"
            style={{
              background:
                "repeating-radial-gradient(ellipse at 40% 45%, #8A5A3B 0 9px, #7c5034 9px 13px, #93613f 13px 22px)",
            }}
          >
            <div className="absolute inset-[18%] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(232,161,58,.22),transparent_70%)]" />
          </div>

          {/* seats */}
          <AnimatePresence>
            {seated.map((id) => {
              const pos = seatPos(seatsView, id);
              const i = seatsView.seats.indexOf(id);
              return (
                <motion.div
                  key={id}
                  layoutId={`seat-${id}`}
                  className="absolute z-[5] -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: holder === id ? 1.12 : 1 }}
                  exit={{ opacity: 0, y: 80, rotate: 20, transition: { duration: 0.5 } }}
                  transition={spring.drop}
                >
                  <Avatar
                    name={nameOf(id) || players.find((p) => p.id === id)?.name || "?"}
                    color={SEAT_COLORS[i % SEAT_COLORS.length]}
                    hot={holder === id}
                  />
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* the bomb, arcing between players */}
          {(view.phase === "live" || exploded) && holder && <BombOnTable view={view} holder={holder} hidden={exploded} />}

          {burstAt && <Burst key={`burst-${view.out.length}`} x={burstAt.x} y={burstAt.y} />}
        </div>

      </motion.div>

      {/* flash to cream */}
      <AnimatePresence>
        {exploded && (
          <motion.div
            key={`flash-${view.out.length}`}
            className="pointer-events-none fixed inset-0 z-30 bg-paper"
            initial={{ opacity: 0.95 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      {/* out shelf */}
      <div className="relative z-10 flex h-20 shrink-0 items-center gap-3 border-t-[8px] border-[#5E3D22] bg-[#3B2A1E] px-6 shadow-[0_-10px_30px_rgba(0,0,0,.4)] lg:h-24 lg:px-10">
        <Doodle kind="cat" className="absolute -top-[clamp(48px,4.4vw,74px)] right-[3%] w-[clamp(104px,9vw,170px)]" />
        <span className="mr-2 text-sm font-semibold uppercase tracking-[0.2em] text-paper/80 lg:text-base">
          {view.out.length > 0 ? "Out" : "Nobody's out yet"}
        </span>
        {view.out.map((id) => (
          <motion.div
            key={id}
            layoutId={`seat-${id}`}
            transition={spring.drop}
            className="flex shrink-0 items-center gap-2 rounded-full bg-black/25 py-1 pl-1 pr-4"
          >
            <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-full border-2 border-paper/60 bg-paper-deep font-display text-lg font-semibold text-ink grayscale lg:h-12 lg:w-12">
              {nameOf(id).slice(0, 1).toUpperCase()}
              <span aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_40%_45%,rgba(30,23,18,.6)_0_22%,transparent_45%)]" />
            </span>
            <span className="text-lg font-medium text-paper/90 line-through decoration-paper/40 lg:text-xl">{nameOf(id)}</span>
          </motion.div>
        ))}
      </div>

      {/* winner */}
      <AnimatePresence>
        {view.phase === "done" && (
          <motion.div
            key="winner"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center px-6 text-center"
            style={{
              background:
                "radial-gradient(ellipse 45% 55% at 50% 45%, #4a3426, #18100b 70%)",
            }}
          >
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-amber lg:text-base">Last one standing</p>
            {view.winner ? (
              <>
                <motion.div
                  initial={{ y: -40, scale: 0.6, rotate: -10 }}
                  animate={{ y: 0, scale: 1, rotate: 0 }}
                  transition={{ ...spring.drop, delay: 0.2 }}
                  className="mt-6"
                >
                  <div
                    className="grid h-28 w-28 place-items-center rounded-full border-[6px] border-polaroid shadow-[0_0_60px_rgba(232,161,58,.45)] lg:h-36 lg:w-36"
                    style={{ background: SEAT_COLORS[winnerSeat % SEAT_COLORS.length] }}
                  >
                    <span className="font-display text-6xl font-semibold text-ink lg:text-7xl">
                      {nameOf(view.winner).slice(0, 1).toUpperCase()}
                    </span>
                  </div>
                </motion.div>
                <motion.p
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ ...spring.thump, delay: 0.35 }}
                  className="font-display mt-5 max-w-[90vw] truncate text-[clamp(3rem,8vw,7.5rem)] font-semibold leading-none tracking-tight text-paper"
                >
                  {nameOf(view.winner)} survives!
                </motion.p>
                <p className="mt-4 text-xl text-paper/85 lg:text-2xl">
                  {view.out.length} {view.out.length === 1 ? "player" : "players"} got blown up. Not them.
                </p>
              </>
            ) : (
              <p className="font-display mt-5 text-6xl font-semibold text-paper">Nobody made it.</p>
            )}
            <div className="mt-10">
              {canStart ? (
                <PaperButton size="lg" onClick={onStart} disabled={players.length < 2} className="shadow-[var(--shadow-lift)]">
                  Play again
                </PaperButton>
              ) : (
                <p className="text-lg text-paper/80">The host can start another round.</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {view.phase === "done" && view.winner && <PaperConfetti count={30} />}
    </div>
  );
}

function BombOnTable({ view, holder, hidden }: { view: PotatoView; holder: string; hidden: boolean }) {
  const to = seatPos(view, holder, 0.62);
  const throwInfo = view.lastThrow && view.lastThrow.to === holder ? view.lastThrow : null;
  const from = throwInfo ? seatPos(view, throwInfo.from, 0.62) : null;
  const key = throwInfo ? `t-${throwInfo.at}` : `r-${view.fuseStartedAt}`;
  // Arc through a point lifted toward the top of the screen.
  const mid = from ? { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 18 } : null;

  return (
    <motion.div
      key={key}
      className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
      initial={from ? { left: `${from.x}%`, top: `${from.y}%`, scale: 1 } : { left: `${to.x}%`, top: `${to.y - 20}%`, scale: 0 }}
      animate={
        hidden
          ? { left: `${to.x}%`, top: `${to.y}%`, scale: 0, opacity: 0 }
          : from && mid
            ? { left: [`${from.x}%`, `${mid.x}%`, `${to.x}%`], top: [`${from.y}%`, `${mid.y}%`, `${to.y}%`], scale: [1, 1.25, 1], rotate: [0, 200, 360] }
            : { left: `${to.x}%`, top: `${to.y}%`, scale: 1 }
      }
      transition={from && !hidden ? { duration: 0.6, ease: [0.3, 0.7, 0.4, 1] } : hidden ? { duration: 0.15 } : spring.drop}
    >
      <Bomb size={130} intensity={view.intensity} />
    </motion.div>
  );
}

function Avatar({ name, color, hot = false, sooty = false }: { name: string; color: string; hot?: boolean; sooty?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative grid size-[clamp(52px,9vh,96px)] place-items-center overflow-hidden rounded-full border-4 border-polaroid shadow-[var(--shadow-card)] ${sooty ? "grayscale" : ""}`}
        style={{ background: color }}
      >
        <span className="font-display text-[clamp(1.6rem,4.5vh,3rem)] font-semibold text-ink">{name.slice(0, 1).toUpperCase()}</span>
        {sooty && (
          <span
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 35% 40%, rgba(30,23,18,.75) 0 18%, transparent 30%), radial-gradient(circle at 65% 62%, rgba(30,23,18,.6) 0 14%, transparent 26%), radial-gradient(circle at 50% 50%, rgba(30,23,18,.35), transparent 70%)",
            }}
          />
        )}
        {hot && (
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full border-4 border-terracotta"
            animate={{ opacity: [0.9, 0.2, 0.9] }}
            transition={{ duration: 0.8, repeat: Infinity }}
          />
        )}
      </div>
      <span className="mt-1.5 max-w-[10rem] truncate rounded-sm bg-polaroid px-3 py-0.5 text-base font-semibold text-ink shadow-[var(--shadow-card)] lg:text-xl">
        {name}
      </span>
    </div>
  );
}

/** Puff of paper confetti and soot from the explosion point. */
function Burst({ x, y }: { x: number; y: number }) {
  const reduced = useReducedMotion();
  const [bits] = useState(() =>
    Array.from({ length: 46 }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      const d = 80 + Math.random() * 260;
      const soot = i % 3 === 0;
      return {
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d - 60,
        size: soot ? 18 + Math.random() * 30 : 8 + Math.random() * 14,
        soot,
        color: ["var(--polaroid)", "var(--amber)", "var(--paper-deep)", "var(--terracotta)"][i % 4],
        spin: (Math.random() - 0.5) * 720,
      };
    }),
  );
  if (reduced) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute z-20" style={{ left: `${x}%`, top: `${y}%` }}>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className={`absolute block ${b.soot ? "rounded-full blur-[3px]" : ""}`}
          style={{
            width: b.size,
            height: b.soot ? b.size : b.size * 0.7,
            background: b.soot ? "rgba(40,30,24,.8)" : b.color,
            marginLeft: -b.size / 2,
            marginTop: -b.size / 2,
          }}
          initial={{ x: 0, y: 0, opacity: 1, scale: b.soot ? 0.4 : 1, rotate: 0 }}
          animate={{ x: b.dx, y: [0, b.dy, b.dy + (b.soot ? -40 : 140)], opacity: [1, 1, 0], scale: b.soot ? 2.2 : 1, rotate: b.spin }}
          transition={{ duration: b.soot ? 1.6 : 1.4, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}
