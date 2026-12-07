"use client";

import { motion } from "motion/react";

/** Mix two hex colours. t = 0 → a, 1 → b. */
function mix(a: string, b: string, t: number) {
  const pa = a.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  const pb = b.match(/\w\w/g)!.map((h) => parseInt(h, 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Cozy-cartoon round bomb with a curly fuse and sparks. `intensity` (0–1)
 * heats it from wood brown to terracotta and speeds up the wobble and tick.
 */
export function Bomb({ intensity = 0, size = 200, lit = true }: { intensity?: number; size?: number; lit?: boolean }) {
  const t = Math.max(0, Math.min(1, intensity));
  const body = mix("8A5A3B", "C2573A", t);
  const shade = mix("5E3D22", "8F3C25", t);
  const period = 1.1 - t * 0.8; // seconds per tick

  return (
    <motion.div
      style={{ width: size, height: size }}
      animate={lit ? { rotate: [-4 - t * 6, 4 + t * 6, -4 - t * 6], scale: [1, 1.04 + t * 0.06, 1] } : { rotate: 0, scale: 1 }}
      transition={{ duration: period, repeat: Infinity, ease: "easeInOut" }}
    >
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden className="overflow-visible">
        {/* fuse */}
        <path d="M120 48 C 132 30, 150 34, 146 18 C 143 8, 156 2, 164 8" fill="none" stroke="#3B2A1E" strokeWidth="6" strokeLinecap="round" />
        <path d="M120 48 C 132 30, 150 34, 146 18 C 143 8, 156 2, 164 8" fill="none" stroke="#C9A06A" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
        {/* cap */}
        <rect x="100" y="40" width="34" height="22" rx="5" transform="rotate(28 117 51)" fill="#4A3426" stroke="#2B211B" strokeWidth="3" />
        {/* body */}
        <circle cx="96" cy="118" r="70" fill={body} stroke="#2B211B" strokeWidth="4" />
        <path d="M 40 140 A 70 70 0 0 0 150 160 A 76 76 0 0 1 40 140 Z" fill={shade} opacity="0.55" />
        <ellipse cx="70" cy="88" rx="18" ry="11" transform="rotate(-30 70 88)" fill="#F4ECDD" opacity="0.55" />
        <circle cx="94" cy="82" r="4" fill="#F4ECDD" opacity="0.5" />
        {/* sparks */}
        {lit &&
          [0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <motion.circle
                key={i}
                cx="166"
                cy="8"
                r={3}
                fill={i % 2 ? "#E8A13A" : "#F4ECDD"}
                animate={{
                  cx: [166, 166 + Math.cos(a) * (14 + t * 10)],
                  cy: [8, 8 + Math.sin(a) * (14 + t * 10)],
                  opacity: [1, 0],
                  r: [3, 1],
                }}
                transition={{ duration: 0.45 - t * 0.2, repeat: Infinity, delay: i * 0.07, ease: "easeOut" }}
              />
            );
          })}
        {lit && (
          <motion.circle
            cx="166"
            cy="8"
            r="7"
            fill="#E8A13A"
            animate={{ r: [6, 9, 6], opacity: [0.9, 1, 0.9] }}
            transition={{ duration: 0.3, repeat: Infinity }}
          />
        )}
      </svg>
    </motion.div>
  );
}
