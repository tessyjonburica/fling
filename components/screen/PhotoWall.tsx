"use client";

import { AnimatePresence, motion } from "motion/react";
import { DoodleLayer } from "@/components/doodles/Doodles";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Polaroid } from "@/components/ui/Polaroid";
import { placePhoto, type Placement } from "@/lib/game/wall";
import { spring } from "@/lib/motion/springs";
import type { RoomEventOf } from "@/lib/realtime/events";
import { joinUrl } from "@/lib/rooms";
import { bestLayout, type CollageBox } from "@/lib/game/collage-layout";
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

/** Learn each photo's real shape so the board can lay it out without cropping. */
export function useAspects(photos: WallPhoto[]) {
  const [aspects, setAspects] = useState<Record<string, number>>({});
  useEffect(() => {
    for (const p of photos) {
      if (aspects[p.id]) continue;
      const img = new Image();
      img.onload = () => {
        const a = img.naturalWidth / img.naturalHeight || 1;
        setAspects((m) => (m[p.id] ? m : { ...m, [p.id]: a }));
      };
      img.src = p.url;
    }
  }, [photos, aspects]);
  return aspects;
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export function PhotoWall({ code, wall }: { code: string; wall: WallState }) {
  const byId = useMemo(() => new Map(wall.photos.map((p) => [p.id, p])), [wall.photos]);
  const stacked = wall.placements.filter((p) => p.stacked);
  const url = useMemo(() => joinUrl(code), [code]);
  const aspects = useAspects(wall.photos);
  const [boardRef, board] = useSize<HTMLDivElement>();
  const onTable = useMemo(() => wall.placements.filter((p) => !p.stacked), [wall.placements]);
  // Same tidy layout as the downloaded collage: real shapes, no overlaps.
  const boxes = useMemo(() => {
    if (!board.w || !board.h) return new Map<string, CollageBox>();
    const items = onTable.map((p) => ({ aspect: aspects[p.id] ?? 1 }));
    const { boxes } = bestLayout(items, board.w, board.h);
    return new Map(boxes.map((b) => [onTable[b.index].id, b]));
  }, [onTable, aspects, board.w, board.h]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-wood p-[clamp(10px,1.2vw,22px)]">
      {/* cork board with a warm lamp glow in the middle */}
      <div
        aria-hidden
        className="absolute inset-[clamp(10px,1.2vw,22px)] rounded-[6px]"
        style={{
          backgroundColor: "var(--cork)",
          backgroundImage:
            "radial-gradient(ellipse at 50% 42%, rgba(255,214,150,.22), transparent 55%), radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(30,16,6,.42) 100%), radial-gradient(rgba(43,33,27,.2) 1px, transparent 1.5px), radial-gradient(rgba(255,240,210,.2) 1px, transparent 1.5px)",
          backgroundSize: "100% 100%, 100% 100%, 9px 9px, 13px 13px",
          backgroundPosition: "0 0, 0 0, 0 0, 4px 6px",
          boxShadow: "inset 0 4px 24px rgba(30,16,6,.55)",
        }}
      />
      <DoodleLayer
        tone="paper"
        spots={[
          { kind: "plane", className: "left-[14%] top-[15%] w-[clamp(170px,18vw,320px)]" },
          { kind: "scribbles", className: "right-[22%] top-[20%] w-[clamp(80px,8vw,150px)] opacity-70" },
          { kind: "mug", className: "bottom-[6%] left-[5%] w-[clamp(70px,6.5vw,124px)]" },
          { kind: "cat", className: "bottom-[4%] left-[40%] w-[clamp(120px,12vw,220px)]" },
          { kind: "plant", className: "bottom-[5%] right-[5%] w-[clamp(84px,8vw,160px)]" },
        ]}
      />
      {/* very slow idle drift of the whole board area (below the labels) */}
      <motion.div
        ref={boardRef}
        className="absolute inset-x-[3%] bottom-[4%] top-[clamp(120px,19vh,180px)]"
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
              box={boxes.get(pl.id)}
              aspect={aspects[pl.id]}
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
            <div className="rotate-[-1.5deg] bg-polaroid px-10 py-8 shadow-[var(--shadow-lift)] lg:px-16 lg:py-12">
              <h2 className="font-display text-6xl font-semibold tracking-tight text-ink lg:text-8xl">Toss one in.</h2>
              <p className="mt-4 text-xl text-ink-soft lg:text-2xl">
                Pick a photo on your phone, then swipe it up at the screen.
              </p>
            </div>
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

function WallItem({
  photo,
  placement,
  stackIndex,
  box,
  aspect,
}: {
  photo: WallPhoto;
  placement: Placement;
  stackIndex: number;
  box?: CollageBox;
  aspect?: number;
}) {
  const { x, y, rotate, tape, stacked } = placement;
  // Pile in the bottom-left corner, each one a touch offset.
  const left = stacked ? `${2 + (stackIndex % 6) * 0.35}%` : box ? `${box.x + box.w / 2}px` : `${x * 100}%`;
  const top = stacked ? `${92 - (stackIndex % 6) * 0.4}%` : box ? `${box.y + box.h / 2}px` : `${y * 100}%`;
  const width = stacked ? "clamp(90px, 9vw, 180px)" : box ? `${box.w}px` : "clamp(100px, 12vw, 250px)";
  const finalRotate = stacked ? ((stackIndex * 37) % 14) - 7 : rotate / 2;

  const drift = Math.max(-700, Math.min(700, photo.vx * 0.35));
  const startY = typeof window === "undefined" ? 900 : window.innerHeight * (1.05 - y) + 260;
  const spin = (photo.vx >= 0 ? -1 : 1) * 160;

  return (
    <motion.div
      layout="position"
      transition={spring.soft}
      className="absolute"
      style={{
        left,
        top,
        width,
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
          aspect={stacked ? undefined : (aspect ?? 1)}
          captionDelay={photo.fresh ? 0.7 : undefined}
          style={{ fontSize: box && !stacked ? Math.max(14, Math.min(30, box.w * 0.075)) : "clamp(12px,1.1vw,22px)" }}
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
