"use client";

import { X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Scoreboard } from "@/components/ui/Scoreboard";
import { spring } from "@/lib/motion/springs";
import type { ScoreRow } from "@/lib/scores";

/** The scoreboard pinned to the big screen's top-right corner, like a note on the fridge. */
export function ScorePanel({
  open,
  rows,
  gains,
  onClose,
}: {
  open: boolean;
  rows: ScoreRow[];
  gains: Record<string, number>;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="scores"
          aria-label="Room scores"
          initial={{ x: 60, y: -30, opacity: 0, rotate: 6 }}
          animate={{ x: 0, y: 0, opacity: 1, rotate: 1.5 }}
          exit={{ x: 60, opacity: 0, rotate: 5 }}
          transition={spring.drop}
          className="fixed right-6 top-6 z-40 w-[clamp(250px,21vw,340px)] bg-polaroid px-5 pb-4 pt-6 text-ink shadow-[var(--shadow-lift)]"
        >
          <span aria-hidden className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-2 bg-amber/60" />
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold tracking-tight">Scoreboard</h2>
            <button
              type="button"
              onClick={onClose}
              title="Hide scores"
              className="-mr-2 grid h-8 w-8 place-items-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              <X size={18} weight="bold" />
              <span className="sr-only">Hide scores</span>
            </button>
          </div>
          <div className="max-h-[min(60vh,520px)] overflow-y-auto">
            <Scoreboard rows={rows} gains={gains} size="screen" limit={8} />
          </div>
          <p className="mt-2 border-t border-ink/10 pt-2 text-sm text-ink-soft">One point for every round you win.</p>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
