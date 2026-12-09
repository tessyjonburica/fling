"use client";

import { DownloadSimple, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Doodle } from "@/components/doodles/Doodles";
import { useAspects, type WallState } from "@/components/screen/PhotoWall";
import { PaperButton } from "@/components/ui/PaperButton";
import { Polaroid } from "@/components/ui/Polaroid";
import { downloadCollage } from "@/lib/image/collage";
import { spring } from "@/lib/motion/springs";
import type { WallPhoto } from "@/lib/wall-photos";

/** Small wobble per photo so the board looks pinned by hand, not gridded. */
function tilt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 50) / 10 - 2.5) * 1;
}

/** The Photo Wall, sized for a phone: a cork board you scroll, newest on top. */
export function PhoneWall({ code, wall, onThrow }: { code: string; wall: WallState; onThrow: () => void }) {
  const aspects = useAspects(wall.photos);
  const [open, setOpen] = useState<WallPhoto | null>(null);
  const [saving, setSaving] = useState(false);
  const photos = [...wall.photos].reverse();

  async function save() {
    setSaving(true);
    try {
      await downloadCollage(code, wall.photos);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="-mx-5 -mb-6 flex min-h-0 flex-1 flex-col bg-wood p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
      <div
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[6px]"
        style={{
          backgroundColor: "var(--cork)",
          backgroundImage:
            "radial-gradient(rgba(43,33,27,.2) 1px, transparent 1.5px), radial-gradient(rgba(255,240,210,.2) 1px, transparent 1.5px)",
          backgroundSize: "9px 9px, 13px 13px",
          backgroundPosition: "0 0, 4px 6px",
          boxShadow: "inset 0 3px 16px rgba(30,16,6,.5)",
        }}
      >
        <div className="flex items-center justify-between gap-3 px-3 pt-3">
          <p className="rotate-[-1.5deg] bg-polaroid px-3 py-1 text-ink shadow-[var(--shadow-card)]">
            <span className="font-display text-lg font-semibold">Photo Wall</span>{" "}
            <span className="tabular text-sm text-ink-soft">
              {wall.photos.length} {wall.photos.length === 1 ? "photo" : "photos"}
            </span>
          </p>
          {wall.photos.length > 0 && (
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="flex h-10 items-center gap-1.5 rounded-full bg-polaroid px-3.5 text-sm font-semibold text-ink shadow-[var(--shadow-card)] disabled:opacity-60"
            >
              <DownloadSimple size={18} weight="bold" aria-hidden />
              {saving ? "Making it…" : "Collage"}
            </button>
          )}
        </div>

        {photos.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="rotate-[-2deg] bg-polaroid px-6 py-6 shadow-[var(--shadow-lift)]">
              <Doodle kind="plane" tone="paper" className="mx-auto mb-2 w-28" />
              <p className="font-display text-3xl font-semibold text-ink">Nothing up yet.</p>
              <p className="mt-1 text-base text-ink-soft">Be the first to pin one.</p>
              <PaperButton className="mt-5" onClick={onThrow}>
                Toss a photo
              </PaperButton>
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-4">
            <ul className="columns-2 gap-3">
              <AnimatePresence initial={false}>
                {photos.map((p) => (
                  <motion.li
                    key={p.id}
                    layout="position"
                    initial={p.fresh ? { y: -60, scale: 1.2, opacity: 0, rotate: tilt(p.id) * 4 } : false}
                    animate={{ y: 0, scale: 1, opacity: 1, rotate: tilt(p.id) }}
                    transition={spring.drop}
                    className="mb-4 break-inside-avoid"
                  >
                    <button type="button" onClick={() => setOpen(p)} className="block w-full text-left" aria-label={`Open photo from ${p.name}`}>
                      <Polaroid src={p.url} name={p.name} caption={p.caption} tape={tilt(p.id) > 0} aspect={aspects[p.id] ?? 1} className="text-[15px]" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            key="lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-night/85 p-5"
            role="dialog"
            aria-label={`Photo from ${open.name}`}
          >
            <motion.div
              initial={{ scale: 0.85, rotate: -4, y: 30 }}
              animate={{ scale: 1, rotate: -1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={spring.drop}
              className="w-full max-w-md"
            >
              <Polaroid src={open.url} name={open.name} caption={open.caption} aspect={aspects[open.id] ?? 1} className="text-2xl" />
            </motion.div>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full bg-polaroid text-ink shadow-[var(--shadow-card)]"
            >
              <X size={20} weight="bold" />
              <span className="sr-only">Close</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
