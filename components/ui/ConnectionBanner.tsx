"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { RoomStatus } from "@/lib/realtime/useRoom";

const GRACE_MS = 2500;

/** A paper slip that drops in when the connection has been down for a bit. */
export function ConnectionBanner({ status }: { status: RoomStatus }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (status === "live") return;
    const id = setTimeout(() => setShown(true), GRACE_MS);
    return () => {
      clearTimeout(id);
      setShown(false);
    };
  }, [status]);

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          role="status"
          initial={{ y: -60, rotate: -2, opacity: 0 }}
          animate={{ y: 0, rotate: -1, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          className="fixed left-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap bg-polaroid px-5 py-3 text-sm text-ink shadow-[var(--shadow-card)]"
        >
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-terracotta" />
          Lost the line for a moment. Reconnecting…
        </motion.div>
      )}
    </AnimatePresence>
  );
}
