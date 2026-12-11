"use client";

import { Trophy } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useState } from "react";
import { Scoreboard } from "@/components/ui/Scoreboard";
import { Sheet } from "@/components/ui/Sheet";
import { spring } from "@/lib/motion/springs";
import type { ScoreRow } from "@/lib/scores";

/** Your points in the phone header; tap for the whole room's scoreboard. */
export function ScoreChip({ rows, gains, meId }: { rows: ScoreRow[]; gains: Record<string, number>; meId: string }) {
  const [open, setOpen] = useState(false);
  const mine = rows.find((r) => r.id === meId)?.points ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-8 items-center gap-1 rounded-full bg-amber/40 pl-2 pr-2.5 text-sm font-semibold text-ink"
      >
        <Trophy size={16} weight="fill" aria-hidden />
        <motion.span
          key={mine}
          initial={gains[meId] ? { scale: 1.8, rotate: -10 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={spring.thump}
          className="font-display tabular inline-block"
        >
          {mine}
        </motion.span>
        <span className="sr-only">{mine === 1 ? "point. See the scoreboard" : "points. See the scoreboard"}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Scoreboard">
        <div className="mt-3 max-h-[55dvh] overflow-y-auto">
          <Scoreboard rows={rows} gains={gains} meId={meId} />
        </div>
        <p className="mt-3 text-sm text-ink-soft">One point for every round you win in this room.</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mt-3 h-11 w-full text-base font-semibold text-ink underline decoration-amber decoration-2 underline-offset-4"
        >
          Back to the game
        </button>
      </Sheet>
    </>
  );
}
