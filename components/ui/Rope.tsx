"use client";

import { useAnimationFrame, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useId, useRef } from "react";

const W = 1600;
const H = 320;
const MID = H / 2;
const TRAVEL = 520; // how far the knot can travel each way

/**
 * Thick braided rope across the screen. `pos` (-1…1) springs the whole rope
 * sideways; `intensity` (0–1) makes it sag and shiver.
 */
export function Rope({ pos, intensity, snapped }: { pos: number; intensity: number; snapped: boolean }) {
  const id = useId().replace(/:/g, "");
  const target = useMotionValue(pos * TRAVEL);
  const offset = useSpring(target, snapped ? { stiffness: 500, damping: 9 } : { stiffness: 110, damping: 16 });
  const intensityMv = useSpring(intensity, { stiffness: 80, damping: 20 });
  const pathRef = useRef<SVGPathElement>(null);
  const shadowRef = useRef<SVGPathElement>(null);
  const outlineRef = useRef<SVGPathElement>(null);
  const knotRef = useRef<SVGGElement>(null);
  const calm = useReducedMotion() ? 0 : 1;

  useEffect(() => {
    target.set(pos * TRAVEL);
  }, [pos, target]);
  useEffect(() => {
    intensityMv.set(intensity);
  }, [intensity, intensityMv]);

  useAnimationFrame((t) => {
    const o = offset.get();
    const i = intensityMv.get();
    const sag = 14 + i * 46 + Math.sin(t / 55) * i * 12 * calm;
    const wob = Math.sin(t / 37) * i * 9 * calm;
    const d = `M ${-900 + o} ${MID} L ${-200 + o} ${MID} Q ${W / 4 + o} ${MID + sag * 0.6 + wob} ${W / 2 + o} ${MID + sag} T ${W + 200 + o} ${MID} L ${W + 900 + o} ${MID}`;
    pathRef.current?.setAttribute("d", d);
    outlineRef.current?.setAttribute("d", d);
    shadowRef.current?.setAttribute("d", d);
    knotRef.current?.setAttribute("transform", `translate(${W / 2 + o} ${MID + sag}) rotate(${wob * 0.6})`);
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" preserveAspectRatio="xMidYMid meet" aria-hidden>
      <defs>
        <pattern id={`braid-${id}`} width="26" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="26" height="40" fill="#C9A06A" />
          <rect width="11" height="40" fill="#A97B47" />
          <rect x="11" width="2" height="40" fill="#7A532E" opacity="0.6" />
          <rect x="24" width="2" height="40" fill="#E2C08A" opacity="0.7" />
        </pattern>
      </defs>
      {/* floor markers */}
      <line x1={W / 2} x2={W / 2} y1={MID - 110} y2={MID + 130} stroke="var(--paper)" strokeOpacity="0.25" strokeWidth="3" strokeDasharray="10 12" />
      <line x1={W / 2 - TRAVEL} x2={W / 2 - TRAVEL} y1={MID - 80} y2={MID + 110} stroke="var(--terracotta)" strokeOpacity="0.7" strokeWidth="4" />
      <line x1={W / 2 + TRAVEL} x2={W / 2 + TRAVEL} y1={MID - 80} y2={MID + 110} stroke="var(--sage)" strokeOpacity="0.8" strokeWidth="4" />

      <path ref={shadowRef} fill="none" stroke="black" strokeOpacity="0.35" strokeWidth="50" transform="translate(0 26)" style={{ filter: "blur(8px)" }} />
      <path ref={outlineRef} fill="none" stroke="#5E3D22" strokeWidth="56" strokeLinecap="round" />
      <path ref={pathRef} fill="none" stroke={`url(#braid-${id})`} strokeWidth="46" strokeLinecap="round" />

      {/* knot marker: a strip of cloth tied round the middle */}
      <g ref={knotRef} transform={`translate(${W / 2} ${MID})`}>
        <g>
          <rect x="-13" y="-34" width="26" height="62" rx="6" fill="var(--amber)" stroke="#9A6417" strokeWidth="3" />
          <path d="M -6 26 L -18 78 L -2 70 Z" fill="var(--amber)" stroke="#9A6417" strokeWidth="3" strokeLinejoin="round" />
          <path d="M 6 26 L 20 74 L 4 68 Z" fill="var(--amber)" stroke="#9A6417" strokeWidth="3" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}
