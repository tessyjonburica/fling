"use client";

import { ArrowsIn, ArrowsOut, Check, Copy, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { MODE_LABELS, MODES, type Mode } from "@/lib/config";
import { spring } from "@/lib/motion/springs";
import type { RoomStatus } from "@/lib/realtime/useRoom";
import { joinUrl } from "@/lib/rooms";
import { setSoundEnabled } from "@/lib/sound";
import { useSoundEnabled } from "@/lib/use-sound";

const HIDE_AFTER_MS = 2800;

/**
 * Host controls, tucked away. Slides up on mouse move / key press / touch and
 * hides again after a few idle seconds (stays while hovered or focused).
 */
/** Modes that are playable so far; the rest show as "coming soon". */
const READY: Mode[] = ["lobby", "wall", "shake", "potato"];

export function ControlDock({
  code,
  mode,
  status,
  onMode,
  canSwitch,
  actions,
  onEnd,
}: {
  code: string;
  mode: Mode;
  status: RoomStatus;
  onMode: (mode: Mode) => void;
  canSwitch: boolean;
  actions?: ReactNode;
  /** Host only: shows a quiet "End room" link in the corner, with the dock. */
  onEnd?: () => void;
}) {
  const [visible, setVisible] = useState(true);
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const soundOn = useSoundEnabled();
  const pinned = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const poke = useCallback(() => {
    setVisible(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!pinned.current) setVisible(false);
    }, HIDE_AFTER_MS);
  }, []);

  useEffect(() => {
    const events = ["mousemove", "keydown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, poke, { passive: true }));
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    timer.current = setTimeout(() => setVisible(false), HIDE_AFTER_MS);
    return () => {
      events.forEach((e) => window.removeEventListener(e, poke));
      document.removeEventListener("fullscreenchange", onFs);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [poke]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(joinUrl(code));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked; the URL is on screen anyway.
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }

  return (
    <AnimatePresence>
      {visible && onEnd && (
        <motion.button
          key="end"
          type="button"
          onClick={onEnd}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseEnter={() => (pinned.current = true)}
          onMouseLeave={() => {
            pinned.current = false;
            poke();
          }}
          onFocus={() => (pinned.current = true)}
          onBlur={() => (pinned.current = false)}
          className="fixed bottom-7 right-6 z-50 rounded-full px-3 py-2 text-sm font-semibold text-paper/80 underline decoration-paper/40 decoration-1 underline-offset-4 hover:text-paper hover:decoration-terracotta"
        >
          End room
        </motion.button>
      )}
      {visible && (
        <motion.nav
          key="dock"
          aria-label="Host controls"
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={spring.base}
          onMouseEnter={() => (pinned.current = true)}
          onMouseLeave={() => {
            pinned.current = false;
            poke();
          }}
          onFocus={() => (pinned.current = true)}
          onBlur={() => (pinned.current = false)}
          className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full border-b-4 border-paper-deep bg-polaroid p-1.5 text-ink shadow-[var(--shadow-lift)]"
        >
          <span
            className="mx-2 h-2.5 w-2.5 rounded-full"
            title={status === "live" ? "Connected" : status === "error" ? "Connection trouble" : "Connecting"}
            style={{
              background:
                status === "live" ? "var(--sage)" : status === "error" ? "var(--terracotta)" : "var(--amber)",
            }}
          />
          {MODES.map((m) => {
            const active = m === mode;
            const ready = READY.includes(m) && canSwitch;
            return (
              <button
                key={m}
                type="button"
                disabled={!ready}
                onClick={() => !active && onMode(m)}
                aria-pressed={active}
                title={
                  !READY.includes(m)
                    ? `${MODE_LABELS[m]} is coming soon`
                    : canSwitch
                      ? MODE_LABELS[m]
                      : "Only the screen that started this room can switch games"
                }
                className={`relative h-10 rounded-full px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:text-ink-soft/50 ${active ? "text-ink" : "text-ink-soft hover:text-ink"}`}
              >
                {active && (
                  <motion.span
                    layoutId="dock-active"
                    className="absolute inset-0 rounded-full bg-amber"
                    transition={spring.base}
                  />
                )}
                <span className="relative">{MODE_LABELS[m]}</span>
              </button>
            );
          })}
          <span aria-hidden className="mx-1 h-6 w-px bg-paper-deep" />
          {actions}
          <button
            type="button"
            onClick={copyLink}
            title="Copy join link"
            className="grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink"
          >
            {copied ? <Check size={20} weight="bold" /> : <Copy size={20} />}
            <span className="sr-only">Copy join link</span>
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundOn)}
            title={soundOn ? "Mute sounds" : "Turn sounds on"}
            aria-pressed={soundOn}
            className="grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink"
          >
            {soundOn ? <SpeakerHigh size={20} /> : <SpeakerSlash size={20} />}
            <span className="sr-only">{soundOn ? "Mute sounds" : "Turn sounds on"}</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={fullscreen ? "Exit full screen" : "Full screen"}
            className="grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink"
          >
            {fullscreen ? <ArrowsIn size={20} /> : <ArrowsOut size={20} />}
            <span className="sr-only">{fullscreen ? "Exit full screen" : "Full screen"}</span>
          </button>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
