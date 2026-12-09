"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { MODES, type Mode } from "@/lib/config";
import { spring } from "@/lib/motion/springs";

const SHORT: Record<Mode, string> = { lobby: "Lobby", wall: "Wall", shake: "Shake", potato: "Potato" };

/**
 * The host's remote control in a phones-only room: switch games, plus the one
 * button the current game needs (start a round, light the fuse…).
 */
export function HostBar({ mode, onMode, action }: { mode: Mode; onMode: (m: Mode) => void; action?: ReactNode }) {
  return (
    <nav
      aria-label="Host controls"
      className="relative z-10 mt-3 rounded-[18px] border-b-4 border-paper-deep bg-polaroid p-2 text-ink shadow-[var(--shadow-lift)]"
    >
      <div className="flex items-center justify-between px-1.5 pb-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-soft">You&apos;re hosting</span>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {MODES.map((m) => {
          const active = m === mode;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onMode(m)}
              aria-pressed={active}
              className={`relative h-10 rounded-full text-sm font-semibold ${active ? "text-ink" : "text-ink-soft"}`}
            >
              {active && (
                <motion.span layoutId="hostbar-active" className="absolute inset-0 rounded-full bg-amber" transition={spring.base} />
              )}
              <span className="relative">{SHORT[m]}</span>
            </button>
          );
        })}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </nav>
  );
}
