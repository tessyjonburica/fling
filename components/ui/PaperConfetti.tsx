"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";

const COLORS = ["var(--polaroid)", "var(--paper-deep)", "var(--amber)", "var(--terracotta)", "var(--sage)", "var(--wood)"];

type Scrap = { x: number; w: number; h: number; color: string; delay: number; dur: number; spin: number; sway: number };

/** Torn paper scraps tumbling down. Not rainbow dots. */
export function PaperConfetti({ count = 70, colors = COLORS }: { count?: number; colors?: string[] }) {
  const reduced = useReducedMotion();
  const [scraps] = useState<Scrap[]>(() =>
    Array.from({ length: count }, () => ({
      x: Math.random() * 100,
      w: 8 + Math.random() * 18,
      h: 6 + Math.random() * 12,
      color: colors[Math.floor(Math.random() * colors.length)],
      delay: Math.random() * 0.6,
      dur: 2.4 + Math.random() * 2,
      spin: (Math.random() - 0.5) * 900,
      sway: (Math.random() - 0.5) * 160,
    })),
  );
  // Falling scraps are pure motion; skip them for reduced motion.
  if (reduced) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {scraps.map((s, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block shadow-[0_1px_1px_rgba(43,28,18,.25)]"
          style={{
            left: `${s.x}%`,
            width: s.w,
            height: s.h,
            background: s.color,
            clipPath: "polygon(0 8%, 30% 0, 62% 10%, 100% 2%, 96% 88%, 70% 100%, 34% 92%, 4% 100%)",
          }}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: "110vh", x: [0, s.sway, -s.sway * 0.5, s.sway * 0.3], rotate: s.spin, opacity: [1, 1, 0.9] }}
          transition={{ duration: s.dur, delay: s.delay, ease: [0.25, 0.1, 0.4, 1] }}
        />
      ))}
    </div>
  );
}
