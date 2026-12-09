"use client";

import { ImageSquare } from "@phosphor-icons/react";
import { AnimatePresence, motion, useAnimate, type PanInfo } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Doodle } from "@/components/doodles/Doodles";
import { MotionPermission } from "@/components/phone/MotionPermission";
import { PaperButton } from "@/components/ui/PaperButton";
import { Polaroid } from "@/components/ui/Polaroid";
import { buzz } from "@/lib/haptics";
import { compressImage } from "@/lib/image/compress";
import { useMotionPermission } from "@/lib/motion/permission";
import { spring } from "@/lib/motion/springs";
import { useFlick } from "@/lib/motion/useFlick";
import type { RoomEventPayload } from "@/lib/realtime/events";
import { uploadWallPhoto } from "@/lib/wall-photos";

const SWIPE_OFFSET = -120;
const SWIPE_VELOCITY = -600;

type Picked = { previewUrl: string; compressed: ReturnType<typeof compressImage> };
type Phase = "pick" | "ready" | "flying" | "landed" | "failed";

export function PhotoThrower({
  roomId,
  name,
  send,
  remote = false,
  onSeeWall,
}: {
  remote?: boolean;
  onSeeWall: () => void;
  roomId: string;
  name: string;
  send: (type: "photo:new", payload: RoomEventPayload<"photo:new">) => void;
}) {
  const [phase, setPhase] = useState<Phase>("pick");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [caption, setCaption] = useState("");
  const [count, setCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const permission = useMotionPermission();

  useEffect(() => () => {
    if (picked) URL.revokeObjectURL(picked.previewUrl);
  }, [picked]);

  function choose(file: File | undefined) {
    if (!file) return;
    const compressed = compressImage(file);
    compressed.catch(() => {}); // surfaced on throw
    setPicked({ previewUrl: URL.createObjectURL(file), compressed });
    setPhase("ready");
  }

  async function toss(vx: number, vy: number) {
    if (phase !== "ready" || !picked) return;
    setPhase("flying");
    buzz(20);
    const id = crypto.randomUUID();
    const upload = picked.compressed.then(({ blob }) =>
      uploadWallPhoto({ roomId, photoId: id, blob, name, caption: caption.trim() || null }),
    );

    // Shoot off the top carrying the gesture's velocity.
    const fly = animate(
      scope.current,
      {
        y: -window.innerHeight * 1.1,
        x: Math.max(-200, Math.min(200, vx * 0.15)),
        scale: 0.55,
        rotate: vx >= 0 ? 10 : -10,
        opacity: 0,
      },
      { type: "spring", stiffness: 90, damping: 18, velocity: Math.min(vy, -800) },
    );

    try {
      const [url] = await Promise.all([upload, fly]);
      send("photo:new", { id, url, name, caption: caption.trim() || null, vx, vy });
      setCount((c) => c + 1);
      setPhase("landed");
      buzz([10, 40, 25]);
    } catch {
      setPhase("failed");
      await animate(scope.current, { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }, spring.base);
    }
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.y < SWIPE_OFFSET || info.velocity.y < SWIPE_VELOCITY) {
      void toss(info.velocity.x, info.velocity.y);
    }
  }

  useFlick(phase === "ready" && permission === "granted", (a) => void toss(a.x * 60, -1400));

  function again() {
    setPicked(null);
    setCaption("");
    setPhase("pick");
  }

  return (
    <section className="flex flex-1 flex-col">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <AnimatePresence mode="wait">
        {phase === "pick" && (
          <motion.div
            key="pick"
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className="relative flex flex-1 flex-col items-center justify-center text-center"
          >
            <Doodle kind="plane" tone="paper" className="absolute -top-1 right-0 w-[46%]" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-[5/6] w-[72%] max-w-[300px] rotate-[-2deg] flex-col items-center justify-center gap-3 border-2 border-dashed border-ink-soft/30 bg-polaroid text-ink-soft shadow-[var(--shadow-card)]"
            >
              <ImageSquare size={44} weight="duotone" />
              <span className="font-hand text-3xl text-ink">pick a photo</span>
            </button>
            <h1 className="font-display mt-10 text-3xl font-semibold tracking-tight text-ink">Toss one in.</h1>
            <p className="mt-2 max-w-[18rem] text-base text-ink-soft">
              Choose a photo, then swipe it up {remote ? "onto the wall" : "at the big screen"}.
            </p>
            {count > 0 && <p className="mt-4 text-sm text-ink-soft">{count} on the wall so far. Nice arm.</p>}
          </motion.div>
        )}

        {(phase === "ready" || phase === "flying" || phase === "failed") && picked && (
          <motion.div
            key="ready"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-1 flex-col"
          >
            <div className="flex flex-1 flex-col items-center justify-center">
              <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-ink-soft">
                {phase === "failed" ? "That one didn't make it. Try again?" : "Swipe up to throw"}
              </p>
              <motion.div
                ref={scope}
                drag={phase === "ready" || phase === "failed" ? "y" : false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.9, bottom: 0.15 }}
                dragSnapToOrigin
                onDragStart={() => phase === "failed" && setPhase("ready")}
                onDragEnd={onDragEnd}
                whileDrag={{ scale: 1.03, boxShadow: "var(--shadow-lift)" }}
                transition={spring.base}
                className="w-[74%] max-w-[320px] touch-none rotate-[-1.5deg] cursor-grab active:cursor-grabbing"
              >
                <Polaroid src={picked.previewUrl} caption={caption || null} name={caption ? undefined : name} className="pointer-events-none text-xl" />
              </motion.div>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <input
                value={caption}
                onChange={(e) => setCaption(e.target.value.slice(0, 60))}
                placeholder="Add a caption (optional)"
                aria-label="Caption"
                maxLength={60}
                className="h-12 w-full rounded-[var(--radius-card)] border-2 border-paper-deep bg-polaroid px-4 font-hand text-2xl text-ink outline-none placeholder:font-sans placeholder:text-base placeholder:text-ink-soft/50 focus:border-amber"
              />
              <MotionPermission reason="So you can flick, not just swipe." fallback="Swipe up works great. Flicking needs motion access." />
              <button type="button" onClick={again} className="text-sm font-medium text-ink-soft underline underline-offset-4">
                Pick a different one
              </button>
            </div>
          </motion.div>
        )}

        {phase === "landed" && (
          <motion.div
            key="landed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-1 flex-col items-center justify-center text-center"
          >
            <motion.p
              initial={{ y: -80, scale: 1.2, rotate: -6 }}
              animate={{ y: 0, scale: 1, rotate: -2 }}
              transition={spring.thump}
              className="font-display text-6xl font-semibold tracking-tight text-ink"
            >
              Landed ✓
            </motion.p>
            <p className="mt-3 text-base text-ink-soft">
              {remote ? "It's pinned on everyone's wall." : "Look up. That's yours on the wall."}
            </p>
            <div className="mt-10 flex flex-col items-center gap-3">
              <PaperButton size="lg" onClick={again}>
                Toss another
              </PaperButton>
              <PaperButton tone="paper" onClick={onSeeWall}>
                See the wall
              </PaperButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
