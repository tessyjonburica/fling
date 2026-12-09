"use client";

import { Check, ShareNetwork } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { useMemo, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { spring } from "@/lib/motion/springs";
import type { PresenceMeta } from "@/lib/realtime/events";
import { joinUrl } from "@/lib/rooms";

const tagColors = ["var(--amber)", "var(--sage)", "var(--terracotta)", "var(--paper-deep)"];

/** Lobby for a phones-only room: invite card plus who's here, on every phone. */
export function RemoteLobby({
  code,
  self,
  players,
  hostName,
  isHost,
}: {
  code: string;
  self: PresenceMeta;
  players: PresenceMeta[];
  hostName: string | null;
  isHost: boolean;
}) {
  const url = useMemo(() => joinUrl(code), [code]);
  const [shared, setShared] = useState(false);

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: APP_NAME, text: `Join my ${APP_NAME} room: ${code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 1600);
      }
    } catch {
      // Share sheet dismissed or clipboard blocked; the code is on screen.
    }
  }

  return (
    <section className="flex flex-1 flex-col gap-5 pt-4">
      <div className="flex items-center gap-4 rounded-[var(--radius-card)] bg-polaroid p-3 shadow-[var(--shadow-card)]">
        <QRCodeSVG value={url} size={240} bgColor="transparent" fgColor="#2B211B" level="M" className="h-24 w-24 shrink-0" title={`Scan to join ${APP_NAME}`} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-soft">Invite friends</p>
          <p className="font-display tabular text-4xl font-semibold leading-none tracking-[0.12em] text-ink">{code}</p>
          <button
            type="button"
            onClick={share}
            className="mt-2 flex h-9 items-center gap-1.5 rounded-full bg-amber px-3.5 text-sm font-semibold text-ink"
          >
            {shared ? <Check size={16} weight="bold" aria-hidden /> : <ShareNetwork size={16} weight="bold" aria-hidden />}
            {shared ? "Link copied" : "Share link"}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Who&apos;s here</h1>
          <span className="font-display tabular text-2xl text-terracotta">{players.length}</span>
        </div>
        <div
          className="min-h-[160px] flex-1 overflow-y-auto rounded-[14px] border-[8px] border-wood p-4"
          style={{
            backgroundColor: "var(--cork)",
            backgroundImage:
              "radial-gradient(rgba(43,33,27,.18) 1px, transparent 1.5px), radial-gradient(rgba(255,240,210,.18) 1px, transparent 1.5px)",
            backgroundSize: "9px 9px, 13px 13px",
            backgroundPosition: "0 0, 4px 6px",
            boxShadow: "inset 0 2px 10px rgba(43,28,18,.35)",
          }}
        >
          <ul className="flex flex-wrap content-start gap-3">
            <AnimatePresence mode="popLayout">
              {players.map((p, i) => (
                <motion.li
                  key={p.id}
                  layout
                  initial={{ y: -80, opacity: 0, rotate: -6 }}
                  animate={{ y: 0, opacity: 1, rotate: ((i * 37) % 7) - 3 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={spring.drop}
                  className="relative bg-polaroid px-4 pb-2 pt-4 shadow-[var(--shadow-card)]"
                >
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-1 h-3 w-3 -translate-x-1/2 rounded-full shadow-[0_2px_2px_rgba(43,28,18,.4)]"
                    style={{ background: tagColors[i % tagColors.length] }}
                  />
                  <span className="block font-hand text-3xl leading-tight text-ink">
                    {p.name}
                    {p.id === self.id && <span className="ml-1 font-sans text-xs font-semibold text-ink-soft">(you)</span>}
                  </span>
                  {p.hosting && (
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta">Host</span>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
        <p className="mt-3 px-1 text-base leading-snug text-ink">
          {isHost
            ? players.length < 2
              ? "Send the code to your friends. Pick a game below once they're in."
              : "Everyone in? Pick a game below."
            : hostName
              ? `${hostName} picks the game. Everything shows up right here on your phone.`
              : "Waiting for the host's phone to come back…"}
        </p>
      </div>
    </section>
  );
}
