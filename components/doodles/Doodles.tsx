"use client";

import { motion, useReducedMotion, type Transition } from "motion/react";
import type { CSSProperties, ReactNode } from "react";

/**
 * Hand-drawn doodle characters that live in the empty corners of a screen.
 * Pure SVG + motion, aria-hidden, never catch clicks. `tone` picks chalk-on-
 * night (big screen) or pencil-on-paper (phones). With reduced motion they sit
 * still.
 */
export type DoodleKind = "cat" | "mug" | "plant" | "lamp" | "buddy" | "plane" | "scribbles" | "buddyCheer";
export type DoodleTone = "night" | "paper";

const loop = (duration: number, delay = 0): Transition => ({ duration, delay, repeat: Infinity, ease: "easeInOut" });

function useInk(tone: DoodleTone) {
  return tone === "night"
    ? { line: "rgba(244,236,221,.62)", soft: "rgba(244,236,221,.14)", accent: "rgba(232,161,58,.55)", warm: "rgba(194,87,58,.5)", leaf: "rgba(124,143,106,.6)" }
    : { line: "rgba(43,33,27,.55)", soft: "rgba(43,33,27,.06)", accent: "rgba(232,161,58,.6)", warm: "rgba(194,87,58,.5)", leaf: "rgba(124,143,106,.7)" };
}

type Ink = ReturnType<typeof useInk>;
type Props = { ink: Ink; still: boolean };

const stroke = (ink: Ink, w = 3) => ({
  stroke: ink.line,
  strokeWidth: w,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
});

/** Eyes that blink every few seconds. */
function Blink({ cx, cy, gap = 14, ink, still, closed = false }: { cx: number; cy: number; gap?: number; ink: Ink; still: boolean; closed?: boolean }) {
  if (closed)
    return (
      <g {...stroke(ink, 2.5)}>
        <path d={`M ${cx - gap / 2 - 4} ${cy} q 4 4 8 0`} />
        <path d={`M ${cx + gap / 2 - 4} ${cy} q 4 4 8 0`} />
      </g>
    );
  return (
    <motion.g
      style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: "view-box" }}
      animate={still ? undefined : { scaleY: [1, 1, 0.1, 1, 1] }}
      transition={{ duration: 4.2, times: [0, 0.9, 0.93, 0.96, 1], repeat: Infinity }}
    >
      <circle cx={cx - gap / 2} cy={cy} r={2.6} fill={ink.line} />
      <circle cx={cx + gap / 2} cy={cy} r={2.6} fill={ink.line} />
    </motion.g>
  );
}

function Cat({ ink, still }: Props) {
  return (
    <svg viewBox="0 0 160 110" className="h-auto w-full overflow-visible">
      {/* loaf */}
      <path {...stroke(ink)} d="M 24 92 C 18 62, 44 40, 80 42 C 116 44, 138 62, 134 92 Z" fill={ink.soft} />
      {/* head + ears */}
      <path d="M 34 64 L 30 40 L 46 52 C 54 48, 62 48, 70 52 L 84 40 L 82 64" {...stroke(ink)} />
      <Blink cx={57} cy={66} gap={16} ink={ink} still={still} closed />
      <path d="M 54 74 q 3 3 6 0" {...stroke(ink, 2)} />
      {/* whiskers */}
      <g {...stroke(ink, 1.6)}>
        <path d="M 40 72 l -14 -2" />
        <path d="M 40 76 l -14 3" />
        <path d="M 74 72 l 14 -2" />
      </g>
      {/* tail swishing */}
      <motion.path
        d="M 132 86 C 150 84, 154 66, 144 58"
        {...stroke(ink)}
        style={{ transformOrigin: "132px 86px", transformBox: "view-box" }}
        animate={still ? undefined : { rotate: [0, -14, 6, 0] }}
        transition={loop(3.4)}
      />
      {/* z z z */}
      {!still &&
        [0, 1, 2].map((i) => (
          <motion.text
            key={i}
            x={96}
            y={34}
            fontSize={18 + i * 5}
            fontFamily="var(--font-caveat), cursive"
            fill={ink.line}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0], x: [96, 104 + i * 6, 112 + i * 10], y: [36, 22 - i * 4, 6 - i * 8] }}
            transition={{ duration: 3.6, delay: i * 1.2, repeat: Infinity, ease: "easeOut" }}
          >
            z
          </motion.text>
        ))}
      {still && (
        <text x={100} y={26} fontSize={22} fontFamily="var(--font-caveat), cursive" fill={ink.line}>
          z
        </text>
      )}
    </svg>
  );
}

function Mug({ ink, still }: Props) {
  return (
    <svg viewBox="0 0 110 120" className="h-auto w-full overflow-visible">
      {/* steam */}
      {[0, 1].map((i) => (
        <motion.path
          key={i}
          d={`M ${42 + i * 18} 40 C ${34 + i * 18} 30, ${50 + i * 18} 22, ${42 + i * 18} 10`}
          {...stroke(ink, 2.5)}
          animate={still ? undefined : { opacity: [0, 0.9, 0], y: [6, -4, -12] }}
          transition={{ duration: 2.8, delay: i * 1.3, repeat: Infinity, ease: "easeOut" }}
          opacity={still ? 0.7 : 0}
        />
      ))}
      {/* body */}
      <path {...stroke(ink)} d="M 24 48 L 28 104 C 28 110, 32 112, 38 112 L 70 112 C 76 112, 80 110, 80 104 L 84 48 Z" fill={ink.accent} fillOpacity={0.35} />
      <path d="M 84 60 C 100 60, 102 88, 82 90" {...stroke(ink)} />
      <path d="M 24 48 L 84 48" {...stroke(ink)} />
      <Blink cx={54} cy={76} gap={16} ink={ink} still={still} />
      <path d="M 48 86 q 6 6 12 0" {...stroke(ink, 2.2)} />
      <circle cx={38} cy={84} r={3.5} fill={ink.warm} />
      <circle cx={70} cy={84} r={3.5} fill={ink.warm} />
    </svg>
  );
}

function Plant({ ink, still }: Props) {
  const leaf = (d: string, origin: string, delay: number, dir = 1) => (
    <motion.path {...stroke(ink, 2.5)}
      d={d}
      fill={ink.leaf}
      fillOpacity={0.45}
      style={{ transformOrigin: origin, transformBox: "view-box" }}
      animate={still ? undefined : { rotate: [0, 6 * dir, -3 * dir, 0] }}
      transition={loop(4.5, delay)}
    />
  );
  return (
    <svg viewBox="0 0 110 150" className="h-auto w-full overflow-visible">
      {leaf("M 55 96 C 30 90, 18 62, 26 44 C 44 52, 56 74, 55 96 Z", "55px 96px", 0, -1)}
      {leaf("M 55 96 C 80 88, 94 60, 86 38 C 66 48, 54 72, 55 96 Z", "55px 96px", 0.6, 1)}
      {leaf("M 55 96 C 48 70, 50 36, 58 18 C 68 38, 64 70, 55 96 Z", "55px 96px", 1.2, 1)}
      {/* pot */}
      <path {...stroke(ink)} d="M 26 96 L 84 96 L 78 140 C 77 144, 74 146, 70 146 L 40 146 C 36 146, 33 144, 32 140 Z" fill={ink.warm} fillOpacity={0.4} />
      <path d="M 22 96 L 88 96" {...stroke(ink, 3.5)} />
      <path d="M 36 112 q 4 3 8 0 M 54 118 q 4 3 8 0" {...stroke(ink, 1.6)} />
    </svg>
  );
}

function Lamp({ ink, still }: Props) {
  return (
    <svg viewBox="0 0 120 170" className="h-auto w-full overflow-visible">
      {/* light cone */}
      <motion.path
        d="M 40 66 L 8 160 L 112 160 L 80 66 Z"
        fill={ink.accent}
        animate={still ? undefined : { opacity: [0.18, 0.28, 0.16, 0.24, 0.18] }}
        transition={loop(5)}
        opacity={0.2}
      />
      <motion.g
        style={{ transformOrigin: "60px 160px", transformBox: "view-box" }}
        animate={still ? undefined : { rotate: [0, -2.5, 2, 0] }}
        transition={loop(6)}
      >
        <path d="M 60 66 L 60 156" {...stroke(ink)} />
        <path d="M 36 160 L 84 160" {...stroke(ink, 4)} />
        {/* shade */}
        <path {...stroke(ink)} d="M 36 66 L 46 26 L 74 26 L 84 66 Z" fill={ink.accent} fillOpacity={0.45} />
        <Blink cx={60} cy={48} gap={14} ink={ink} still={still} />
        <path d="M 55 56 q 5 4 10 0" {...stroke(ink, 2)} />
        {/* pull string */}
        <path d="M 76 66 L 76 82" {...stroke(ink, 1.6)} />
        <circle cx={76} cy={85} r={3} fill={ink.line} />
      </motion.g>
    </svg>
  );
}

/** A round little potato fellow. `cheer` makes him hop with arms up. */
function Buddy({ ink, still, cheer = false }: Props & { cheer?: boolean }) {
  return (
    <svg viewBox="0 0 110 130" className="h-auto w-full overflow-visible">
      <motion.g
        animate={still ? undefined : cheer ? { y: [0, -14, 0, -6, 0] } : { y: [0, -3, 0], rotate: [0, -3, 3, 0] }}
        transition={cheer ? loop(1.1) : loop(3.2)}
        style={{ transformOrigin: "55px 110px", transformBox: "view-box" }}
      >
        {/* arms */}
        {cheer ? (
          <g {...stroke(ink)}>
            <path d="M 22 66 L 8 40" />
            <path d="M 88 66 L 102 40" />
          </g>
        ) : (
          <g {...stroke(ink)}>
            <path d="M 22 72 L 10 86" />
            <path d="M 88 72 L 100 86" />
          </g>
        )}
        {/* body */}
        <path {...stroke(ink)}
          d="M 55 28 C 82 26, 94 50, 92 74 C 90 98, 74 112, 54 112 C 32 112, 18 98, 18 74 C 18 48, 30 30, 55 28 Z"
          fill={ink.accent}
          fillOpacity={0.4}
        />
        <path d="M 36 50 l 3 2 M 70 96 l 3 1 M 74 46 l 2 3" {...stroke(ink, 2)} />
        <Blink cx={55} cy={68} gap={18} ink={ink} still={still} />
        <path d={cheer ? "M 46 80 q 9 10 18 0 Z" : "M 48 80 q 7 6 14 0"} {...stroke(ink, 2.4)} />
      </motion.g>
      {/* feet */}
      <g {...stroke(ink)}>
        <path d="M 42 112 l -6 10 l 10 0" />
        <path d="M 68 112 l 6 10 l -10 0" />
      </g>
    </svg>
  );
}

function Plane({ ink, still }: Props) {
  return (
    <svg viewBox="0 0 220 110" className="h-auto w-full overflow-visible">
      <path d="M 10 90 C 50 100, 80 40, 120 60 C 150 74, 160 50, 176 40" {...stroke(ink, 2)} strokeDasharray="4 8" />
      <motion.g
        animate={still ? undefined : { x: [0, 8, -4, 0], y: [0, -8, 4, 0], rotate: [0, -6, 4, 0] }}
        transition={loop(5)}
        style={{ transformOrigin: "190px 34px", transformBox: "view-box" }}
      >
        <path {...stroke(ink, 2.5)} d="M 170 40 L 214 18 L 196 56 L 188 44 Z" fill={ink.soft} />
        <path d="M 188 44 L 214 18" {...stroke(ink, 2)} />
      </motion.g>
    </svg>
  );
}

function Scribbles({ ink, still }: Props) {
  return (
    <svg viewBox="0 0 160 120" className="h-auto w-full overflow-visible">
      <motion.path
        d="M 30 30 l 4 10 l 11 1 l -8 7 l 3 11 l -10 -6 l -10 6 l 3 -11 l -8 -7 l 11 -1 Z"
        {...stroke(ink, 2.2)}
        style={{ transformOrigin: "34px 45px", transformBox: "view-box" }}
        animate={still ? undefined : { rotate: [0, 12, 0], scale: [1, 1.08, 1] }}
        transition={loop(4)}
      />
      <path d="M 80 24 c 10 -10, 22 4, 12 12 c -8 6, -18 -4, -8 -10 c 8 -4, 16 2, 18 10" {...stroke(ink, 2)} />
      <path d="M 20 96 q 12 -12 24 0 t 24 0 t 24 0" {...stroke(ink, 2.2)} />
      <path d="M 120 80 c 6 -10, 20 -4, 14 6 l -10 12 l -10 -12 c -6 -10, 8 -16, 14 -6" stroke={ink.warm} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </svg>
  );
}

const DOODLES: Record<DoodleKind, (p: Props) => ReactNode> = {
  cat: Cat,
  mug: Mug,
  plant: Plant,
  lamp: Lamp,
  buddy: (p) => <Buddy {...p} />,
  buddyCheer: (p) => <Buddy {...p} cheer />,
  plane: Plane,
  scribbles: Scribbles,
};

export type DoodleSpot = { kind: DoodleKind; className: string; style?: CSSProperties; flip?: boolean };

/** One doodle, positioned by the caller. */
export function Doodle({ kind, tone = "night", className = "", style, flip }: { kind: DoodleKind; tone?: DoodleTone; className?: string; style?: CSSProperties; flip?: boolean }) {
  const still = Boolean(useReducedMotion());
  const ink = useInk(tone);
  const Comp = DOODLES[kind];
  return (
    <div aria-hidden className={`pointer-events-none select-none ${className}`} style={{ ...style, transform: flip ? "scaleX(-1)" : undefined }}>
      <Comp ink={ink} still={still} />
    </div>
  );
}

/** A set of doodles behind a screen's content. Hidden on very small screens where space is tight. */
export function DoodleLayer({ spots, tone = "night", className = "" }: { spots: DoodleSpot[]; tone?: DoodleTone; className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}>
      {spots.map((s, i) => (
        <Doodle key={i} kind={s.kind} tone={tone} className={`absolute ${s.className}`} style={s.style} flip={s.flip} />
      ))}
    </div>
  );
}
