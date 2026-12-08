"use client";

import { AnimatePresence, motion } from "motion/react";
import { DoodleLayer } from "@/components/doodles/Doodles";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useMemo, useState } from "react";
import { Polaroid } from "@/components/ui/Polaroid";
import { placePhoto, type Placement } from "@/lib/game/wall";
import { spring } from "@/lib/motion/springs";
import type { RoomEventOf } from "@/lib/realtime/events";
import { joinUrl } from "@/lib/rooms";
import { isWallUrl, listWallPhotos, type WallPhoto } from "@/lib/wall-photos";

export type WallState = { photos: WallPhoto[]; placements: Placement[] };

type On = <T extends "photo:new">(type: T, handler: (e: RoomEventOf<T>) => void) => () => void;

/** Holds the wall's photos + layout. Lives in ScreenRoom so downloads can use it. */
export function useWall(code: string, on: On, active: boolean) {
  const [wall, setWall] = useState<WallState>({ photos: [], placements: [] });

  // Late-loading screen (or a reload): fetch what's already been thrown.
  useEffect(() => {
    let cancelled = false;
    listWallPhotos(code)
      .then((photos) => {
        if (cancelled || photos.length === 0) return;
        setWall((w) => {
          let placements = w.placements;
          const known = new Set(w.photos.map((p) => p.id));
          const fresh = photos.filter((p) => !known.has(p.id));
          for (const p of fresh) placements = placePhoto(placements, p.id);
          return { photos: [...fresh, ...w.photos], placements };
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [code]);

  useEffect(
    () =>
      on("photo:new", (e) => {
        if (!active || !isWallUrl(e.url)) return;
        setWall((w) => {
          if (w.photos.some((p) => p.id === e.id)) return w;
          const photo: WallPhoto = { id: e.id, url: e.url, name: e.name, caption: e.caption, vx: e.vx, vy: e.vy, fresh: true };
          return { photos: [...w.photos, photo], placements: placePhoto(w.placements, e.id) };
        });
      }),
    [on, active],
  );

  return wall;
}

const PHOTO_W = "clamp(96px, 11vw, 240px)";

export function PhotoWall({ code, wall }: { code: string; wall: WallState }) {
  const byId = useMemo(() => new Map(wall.photos.map((p) => [p.id, p])), [wall.photos]);
  const stacked = wall.placements.filter((p) => p.stacked);
  const url = useMemo(() => joinUrl(code), [code]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <DoodleLayer
        spots={[
          { kind: "plane", className: "left-[14%] top-[15%] w-[clamp(170px,18vw,320px)]" },
          { kind: "scribbles", className: "right-[22%] top-[20%] w-[clamp(80px,8vw,150px)] opacity-70" },
          { kind: "mug", className: "bottom-[6%] left-[5%] w-[clamp(70px,6.5vw,124px)]" },
          { kind: "cat", className: "bottom-[4%] left-[40%] w-[clamp(120px,12vw,220px)]" },
          { kind: "plant", className: "bottom-[5%] right-[5%] w-[clamp(84px,8vw,160px)]" },
        ]}
      />
      {/* very slow idle drift of the whole table */}
      <motion.div
        className="absolute inset-0"
        animate={{ x: [0, 10, -8, 0], y: [0, -6, 5, 0] }}
        transition={{ duration: 48, repeat: Infinity, ease: "easeInOut" }}
      >
        {wall.placements.map((pl) => {
          const photo = byId.get(pl.id);
          if (!photo) return null;
          const stackIndex = pl.stacked ? stacked.indexOf(pl) : 0;
          return (
            <WallItem
              key={pl.id}
              photo={photo}
              placement={pl}
              stackIndex={stackIndex}
            />
          );
        })}
      </motion.div>

      <AnimatePresence>
        {wall.photos.length === 0 && (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center"
          >
            <h2 className="font-display text-6xl font-semibold tracking-tight text-paper lg:text-8xl">Toss one in.</h2>
            <p className="mt-4 text-xl text-paper/85 lg:text-2xl">
              Pick a photo on your phone, then swipe it up at the screen.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* corner join card so late arrivals can still get in */}
      <div className="absolute right-5 top-5 z-[60] flex rotate-[2deg] items-center gap-3 bg-polaroid p-2.5 pr-4 text-ink shadow-[var(--shadow-card)] lg:right-8 lg:top-8">
        <QRCodeSVG value={url} size={160} bgColor="transparent" fgColor="#2B211B" className="h-16 w-16 lg:h-20 lg:w-20" />
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft lg:text-xs">Join</p>
          <p className="font-display tabular text-3xl font-semibold leading-none tracking-[0.12em] lg:text-4xl">{code}</p>
        </div>
      </div>

      <div className="absolute left-5 top-5 z-[60] rotate-[-1.5deg] bg-polaroid px-4 py-2 text-ink shadow-[var(--shadow-card)] lg:left-8 lg:top-8">
        <p className="font-display text-2xl font-semibold lg:text-3xl">Photo Wall</p>
        <p className="tabular text-base text-ink-soft lg:text-lg">
          {wall.photos.length} {wall.photos.length === 1 ? "photo" : "photos"}
        </p>
      </div>
    </div>
  );
}

function WallItem({ photo, placement, stackIndex }: { photo: WallPhoto; placement: Placement; stackIndex: number }) {
  const { x, y, rotate, tape, stacked } = placement;
  // Pile in the bottom-left corner, each one a touch offset.
  const left = stacked ? 7 + (stackIndex % 6) * 0.35 : x * 100;
  const top = stacked ? 84 - (stackIndex % 6) * 0.4 : y * 100;
  const finalRotate = stacked ? ((stackIndex * 37) % 14) - 7 : rotate;

  const drift = Math.max(-700, Math.min(700, photo.vx * 0.35));
  const startY = typeof window === "undefined" ? 900 : window.innerHeight * (1.05 - y) + 260;
  const spin = (photo.vx >= 0 ? -1 : 1) * 160;

  return (
    <motion.div
      layout="position"
      transition={spring.soft}
      className="absolute"
      style={{
        left: `${left}%`,
        top: `${top}%`,
        width: PHOTO_W,
        translate: "-50% -50%",
        zIndex: stacked ? stackIndex : 100 + stackIndex,
      }}
    >
      <motion.div
        initial={photo.fresh ? { x: -drift, y: startY, rotate: rotate + spin, scale: 1.35 } : false}
        animate={{ x: 0, y: 0, rotate: finalRotate, scale: stacked ? 0.55 : 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 11, mass: 0.9 }}
        className="relative"
      >
        {photo.fresh && !stacked && <Thud />}
        <Polaroid
          src={photo.url}
          name={photo.name}
          caption={photo.caption}
          tape={tape}
          captionDelay={photo.fresh ? 0.7 : undefined}
          className="text-[clamp(12px,1.1vw,22px)]"
        />
      </motion.div>
    </motion.div>
  );
}

/** Soft shadow "thud" plus a few dust puffs when a photo lands. */
function Thud() {
  const puffs = [-150, -115, -70, -30, 20, 60, 105, 145];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <motion.span
        className="absolute inset-x-[8%] -bottom-[6%] h-[14%] rounded-[50%] bg-black/40 blur-md"
        initial={{ opacity: 0, scaleX: 1.6 }}
        animate={{ opacity: [0, 0.55, 0.2], scaleX: [1.6, 0.95, 1] }}
        transition={{ duration: 0.9, delay: 0.38, times: [0, 0.35, 1] }}
      />
      {puffs.map((deg, i) => {
        const rad = (deg * Math.PI) / 180;
        const dist = 70 + (i % 3) * 25;
        return (
          <motion.span
            key={deg}
            className="absolute left-1/2 top-[92%] h-3 w-3 rounded-full bg-paper-deep/70 blur-[1px]"
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
            animate={{
              opacity: [0, 0.8, 0],
              x: Math.cos(rad) * dist,
              y: [0, Math.sin(rad) * dist * 0.35 - 18],
              scale: [0.4, 1.4, 1.9],
            }}
            transition={{ duration: 0.9, delay: 0.42, ease: "easeOut" }}
          />
        );
      })}
    </div>
  );
}
