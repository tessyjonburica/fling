"use client";

import { AnimatePresence, motion } from "motion/react";
import { Doodle, DoodleLayer } from "@/components/doodles/Doodles";
import { Trophy } from "@phosphor-icons/react";
import { QRCodeSVG } from "qrcode.react";
import { useMemo } from "react";
import { APP_NAME } from "@/lib/config";
import { spring } from "@/lib/motion/springs";
import type { PresenceMeta } from "@/lib/realtime/events";
import { joinUrl } from "@/lib/rooms";
import type { ScoreRow } from "@/lib/scores";

/** Deterministic little wobble per player so tags don't jump on re-render. */
function tilt(id: string): number {
  let h = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) / 0xffffffff) * 10 - 5;
}

const tagColors = ["var(--amber)", "var(--sage)", "var(--terracotta)", "var(--paper-deep)"];

export function Lobby({ code, players, scores = [] }: { code: string; players: PresenceMeta[]; scores?: ScoreRow[] }) {
  const points = useMemo(() => new Map(scores.map((s) => [s.id, s.points])), [scores]);
  const url = useMemo(() => joinUrl(code), [code]);
  const displayUrl = url.replace(/^https?:\/\//, "");

  return (
    <main className="lamp-flicker relative mx-auto grid min-h-dvh max-w-[1760px] items-center gap-10 px-6 py-10 lg:h-dvh lg:min-h-[560px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-16 lg:py-[4vh]">
      <DoodleLayer
        className="hidden lg:block"
        spots={[
          { kind: "plant", className: "bottom-[4vh] left-[27%] w-[clamp(84px,7.5vw,150px)]" },
          { kind: "mug", className: "bottom-[4vh] left-[34%] w-[clamp(64px,5.2vw,110px)]" },
          { kind: "scribbles", className: "top-[3vh] left-[33%] w-[clamp(80px,7vw,140px)] opacity-70" },
        ]}
      />
      {/* Join card */}
      <section className="relative z-[1] flex flex-col items-center text-center lg:items-start lg:text-left">
        <p className="text-lg font-medium tracking-wide text-paper/85 lg:text-2xl">
          Grab your phone. Join at
        </p>
        <p className="mt-1 text-xl font-semibold text-amber lg:text-3xl">{displayUrl.replace(/\/play\/.*/, "")}</p>

        <h1
          aria-label={`Room code ${code.split("").join(" ")}`}
          className="font-display tabular mt-6 flex gap-2 text-[22vw] leading-none font-semibold tracking-tight text-paper sm:text-8xl lg:gap-3 lg:text-[min(12rem,19vh)]"
        >
          {code.split("").map((ch, i) => (
            <motion.span
              key={i}
              initial={{ y: -60, opacity: 0, rotate: -8 }}
              animate={{ y: 0, opacity: 1, rotate: [-3, 2, -1, 3][i] }}
              transition={{ ...spring.thump, delay: 0.1 + i * 0.08 }}
              className="inline-block"
            >
              {ch}
            </motion.span>
          ))}
        </h1>

        <motion.figure
          initial={{ y: 80, opacity: 0, rotate: 6 }}
          animate={{ y: 0, opacity: 1, rotate: -2.5 }}
          transition={{ ...spring.drop, delay: 0.45 }}
          className="relative mt-8 bg-polaroid p-4 pb-12 shadow-[var(--shadow-lift)] lg:mt-[4vh] lg:p-5 lg:pb-14"
        >
          <span
            aria-hidden
            className="absolute -top-3 left-1/2 h-7 w-24 -translate-x-1/2 rotate-[3deg] bg-amber/55"
          />
          <QRCodeSVG
            value={url}
            size={512}
            bgColor="transparent"
            fgColor="#2B211B"
            level="M"
            className="size-[180px] lg:size-[min(280px,30vh)]"
            title={`Scan to join ${APP_NAME}`}
          />
          <figcaption className="absolute bottom-3 left-0 right-0 text-center font-hand text-2xl text-ink-soft lg:text-3xl">
            scan me
          </figcaption>
        </motion.figure>
      </section>

      {/* Corkboard */}
      <section aria-label="Who's here" className="relative z-[1] flex min-h-0 flex-col lg:h-full">
        <div className="mb-4 flex items-baseline justify-between px-2">
          <h2 className="font-display text-3xl font-semibold text-paper lg:text-5xl">
            Who&apos;s here
          </h2>
          <p className="font-display tabular text-2xl text-amber lg:text-4xl">{players.length}</p>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
        <Doodle kind="cat" className="absolute -top-[clamp(44px,4.6vw,78px)] left-[38%] z-10 w-[clamp(90px,8vw,150px)]" />
        <div
          className="relative min-h-[320px] flex-1 overflow-y-auto rounded-[18px] border-[14px] border-wood p-6 shadow-[var(--shadow-lift)] lg:min-h-0 lg:p-10"
          style={{
            backgroundColor: "var(--cork)",
            backgroundImage:
              "radial-gradient(rgba(43,33,27,.18) 1px, transparent 1.5px), radial-gradient(rgba(255,240,210,.18) 1px, transparent 1.5px)",
            backgroundSize: "9px 9px, 13px 13px",
            backgroundPosition: "0 0, 4px 6px",
            boxShadow: "inset 0 2px 12px rgba(43,28,18,.35), var(--shadow-lift)",
          }}
        >
          <AnimatePresence>
            {players.length === 0 && (
              <motion.p
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center px-8 text-center font-hand text-3xl text-ink/75 lg:text-5xl"
              >
                Waiting for the first brave soul…
              </motion.p>
            )}
          </AnimatePresence>

          <motion.ul layout className="flex flex-wrap content-start gap-4 lg:gap-6">
            <AnimatePresence mode="popLayout">
              {players.map((p, i) => (
                <motion.li
                  key={p.id}
                  layout
                  initial={{ y: -220, opacity: 0, rotate: tilt(p.id) * 3, scale: 1.15 }}
                  animate={{ y: 0, opacity: 1, rotate: tilt(p.id), scale: 1 }}
                  exit={{ y: 40, opacity: 0, rotate: tilt(p.id) * 2, transition: { duration: 0.25 } }}
                  transition={spring.drop}
                  className="relative bg-polaroid px-5 pb-3 pt-5 shadow-[var(--shadow-card)] lg:px-7 lg:pb-4 lg:pt-7"
                >
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-1.5 h-3.5 w-3.5 -translate-x-1/2 rounded-full shadow-[0_2px_2px_rgba(43,28,18,.4)] lg:h-4 lg:w-4"
                    style={{ background: tagColors[i % tagColors.length] }}
                  />
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft lg:text-xs">
                    Hello, I&apos;m
                  </span>
                  <span className="block font-hand text-3xl leading-tight text-ink lg:text-5xl">{p.name}</span>
                  {(points.get(p.id) ?? 0) > 0 && (
                    <span
                      title="Rounds won in this room"
                      className="font-display tabular absolute -right-3 -top-3 flex h-9 rotate-6 items-center gap-1 rounded-full bg-amber px-2.5 text-base font-semibold text-ink shadow-[var(--shadow-card)] lg:h-11 lg:px-3 lg:text-xl"
                    >
                      <Trophy weight="fill" aria-hidden className="size-4 lg:size-5" />
                      {points.get(p.id)}
                      <span className="sr-only"> points</span>
                    </span>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 px-2">
          <p className="flex-1 text-base text-paper/85 lg:text-xl">
            {players.length === 0
              ? "Scan the code or type the letters on your phone."
              : "Everyone in? Pick a game from the menu at the bottom of the screen."}
          </p>
          {/* the host's own device is the screen, so tell them how to play too */}
          <p className="max-w-[23rem] shrink-0 rotate-[1.5deg] bg-amber px-4 py-2.5 text-sm leading-snug text-ink shadow-[var(--shadow-card)] lg:text-base">
            <span className="font-semibold">You&apos;re the screen.</span> Playing too? Scan the code with your own phone.
          </p>
        </div>
      </section>
    </main>
  );
}
