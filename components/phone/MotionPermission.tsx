"use client";

import { motion } from "motion/react";
import { requestMotionPermission, useMotionPermission } from "@/lib/motion/permission";
import { spring } from "@/lib/motion/springs";

/**
 * iOS only lets a page read motion sensors after a tap. Shows a small,
 * friendly prompt when that tap is needed; says what still works if denied.
 */
export function MotionPermission({ fallback, reason }: { fallback: string; reason: string }) {
  const permission = useMotionPermission();

  if (permission === "needs-tap")
    return (
      <motion.button
        type="button"
        onClick={() => void requestMotionPermission()}
        whileTap={{ scale: 0.97 }}
        transition={spring.press}
        className="w-full rounded-[var(--radius-card)] border-2 border-dashed border-amber bg-amber/10 px-4 py-3 text-left text-base font-semibold text-ink"
      >
        Tap to wake your phone&apos;s senses
        <span className="mt-0.5 block text-sm font-normal text-ink-soft">{reason}</span>
      </motion.button>
    );

  if (permission === "denied" || permission === "unsupported")
    return <p className="text-center text-sm text-ink-soft">{fallback}</p>;

  return null;
}
