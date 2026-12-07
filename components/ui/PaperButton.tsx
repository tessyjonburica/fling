"use client";

import { motion, type HTMLMotionProps } from "motion/react";
import { spring } from "@/lib/motion/springs";

type Tone = "amber" | "ink" | "paper" | "terracotta" | "sage";

const tones: Record<Tone, string> = {
  amber: "bg-amber text-ink border-[#b9791f]",
  ink: "bg-ink text-paper border-black",
  paper: "bg-polaroid text-ink border-paper-deep",
  terracotta: "bg-terracotta text-paper border-[#8f3c25]",
  sage: "bg-sage text-paper border-[#56664a]",
};

type Props = HTMLMotionProps<"button"> & { tone?: Tone; size?: "md" | "lg" };

/** A button that feels pressable: thick bottom edge, springy squish. */
export function PaperButton({ tone = "amber", size = "md", className = "", ...props }: Props) {
  return (
    <motion.button
      whileTap={{ scale: 0.97, y: 2 }}
      transition={spring.press}
      className={[
        "inline-flex select-none items-center justify-center gap-2 rounded-[var(--radius-button)]",
        "border-b-4 font-semibold tracking-tight shadow-[var(--shadow-sm)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber",
        size === "lg" ? "h-14 px-8 text-lg" : "h-11 px-6 text-base",
        tones[tone],
        className,
      ].join(" ")}
      {...props}
    />
  );
}
