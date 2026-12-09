"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { spring } from "@/lib/motion/springs";

/**
 * A sheet of paper that slides up over the page and asks one thing. Bottom
 * sheet on phones, a centred card on wide screens. Escape or a tap on the
 * dimmed backdrop closes it (unless `busy`).
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  busy?: boolean;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    // Focus the first button so keyboard and screen-reader users land inside.
    const id = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("button")?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, [open, onClose, busy]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet"
          className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => !busy && onClose()}
            className="absolute inset-0 cursor-default bg-[rgba(30,20,14,.55)]"
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ y: 80, rotate: 1.5, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={spring.base}
            className="relative m-3 w-full max-w-sm rounded-[18px] border-b-4 border-paper-deep bg-polaroid px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 text-ink shadow-[var(--shadow-lift)]"
          >
            <h2 id={titleId} className="font-display text-2xl font-semibold tracking-tight">
              {title}
            </h2>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
