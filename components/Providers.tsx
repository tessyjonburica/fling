"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { spring } from "@/lib/motion/springs";

/** Springs by default; swaps transforms for fades when reduced motion is on. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring.base}>
      {children}
    </MotionConfig>
  );
}
