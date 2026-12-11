"use client";

import { AnimatePresence, motion } from "motion/react";
import { spring } from "@/lib/motion/springs";
import { standings, type ScoreRow } from "@/lib/scores";

/**
 * The room's running score: a paper card, best first, one point per round won.
 * `size="screen"` is for the big screen, `"phone"` for a sheet on a phone.
 */
export function Scoreboard({
  rows,
  gains = {},
  meId,
  limit,
  size = "phone",
}: {
  rows: ScoreRow[];
  /** Points just won, by player id (shown as "+1" for a few seconds). */
  gains?: Record<string, number>;
  meId?: string;
  limit?: number;
  size?: "screen" | "phone";
}) {
  const all = standings(rows);
  const shown = limit ? all.slice(0, limit) : all;
  const hidden = all.length - shown.length;
  const big = size === "screen";

  if (all.length === 0)
    return (
      <p className={`text-ink-soft ${big ? "text-lg" : "text-base"} leading-snug`}>
        No points yet. Win a round of Shake Battle or Hot Potato to get on the board.
      </p>
    );

  return (
    <div>
      <ol className="flex flex-col">
        <AnimatePresence initial={false}>
          {shown.map((r) => {
            const me = r.id === meId;
            const gain = gains[r.id];
            return (
              <motion.li
                key={r.id}
                layout
                transition={spring.base}
                className={`flex items-center gap-3 border-b border-dashed border-ink/15 last:border-b-0 ${big ? "py-2" : "py-2.5"} ${me ? "-mx-2 rounded-md bg-amber/30 px-2" : ""}`}
              >
                <span
                  aria-label={`Place ${r.place}`}
                  className={`font-display tabular grid shrink-0 place-items-center rounded-full font-semibold ${big ? "h-9 w-9 text-lg" : "h-8 w-8 text-base"} ${r.place === 1 ? "bg-amber text-ink" : "bg-paper-deep text-ink-soft"}`}
                >
                  {r.place}
                </span>
                <span className={`min-w-0 flex-1 truncate font-hand leading-tight text-ink ${big ? "text-3xl" : "text-[1.75rem]"}`}>
                  {r.name}
                  {me && <span className="ml-1.5 align-middle font-sans text-xs font-semibold uppercase tracking-[0.15em] text-ink-soft">you</span>}
                </span>
                <AnimatePresence>
                  {gain && (
                    <motion.span
                      key="gain"
                      initial={{ y: 10, opacity: 0, scale: 0.6 }}
                      animate={{ y: 0, opacity: 1, scale: 1 }}
                      exit={{ y: -10, opacity: 0 }}
                      transition={spring.thump}
                      className="rounded-full bg-sage px-2 py-0.5 text-sm font-bold text-paper"
                    >
                      +{gain}
                    </motion.span>
                  )}
                </AnimatePresence>
                <motion.span
                  key={r.points}
                  initial={gain ? { scale: 1.6, rotate: -8 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={spring.thump}
                  className={`font-display tabular shrink-0 text-right font-semibold text-ink ${big ? "min-w-[2.5ch] text-4xl" : "min-w-[2ch] text-3xl"}`}
                >
                  {r.points}
                </motion.span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
      {hidden > 0 && (
        <p className={`mt-1 text-ink-soft ${big ? "text-base" : "text-sm"}`}>
          and {hidden} more on the board
        </p>
      )}
    </div>
  );
}
