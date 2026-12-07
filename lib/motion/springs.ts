/** Shared spring presets. Baseline is 260/22; tune per element from here. */
export const spring = {
  base: { type: "spring", stiffness: 260, damping: 22 },
  press: { type: "spring", stiffness: 500, damping: 30 },
  drop: { type: "spring", stiffness: 320, damping: 14 },
  thump: { type: "spring", stiffness: 420, damping: 12 },
  soft: { type: "spring", stiffness: 140, damping: 20 },
} as const;
