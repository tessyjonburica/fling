"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Join } from "@/components/phone/Join";
import { PhotoThrower } from "@/components/phone/PhotoThrower";
import { PotatoController } from "@/components/phone/PotatoController";
import { ShakeController } from "@/components/phone/ShakeController";
import { ConnectionBanner } from "@/components/ui/ConnectionBanner";
import { DoodleLayer } from "@/components/doodles/Doodles";
import { RoomMessage } from "@/components/ui/RoomMessage";
import { MODE_LABELS, type Mode } from "@/lib/config";
import { getPlayerId, saveName } from "@/lib/identity";
import { spring } from "@/lib/motion/springs";
import { useWakeLock } from "@/lib/motion/useWakeLock";
import type { PresenceMeta } from "@/lib/realtime/events";
import { useRoom } from "@/lib/realtime/useRoom";
import type { Room } from "@/lib/rooms";
import { useHydrated } from "@/lib/use-hydrated";
import { useRoomLookup } from "@/lib/use-room-lookup";

export function PhoneRoom({ code }: { code: string }) {
  const lookup = useRoomLookup(code);
  const hydrated = useHydrated();

  if (lookup.state === "missing")
    return (
      <RoomMessage title="Hmm, no room by that code.">
        Double-check the letters on the big screen. Rooms close after a day.
      </RoomMessage>
    );
  if (lookup.state === "error") return <RoomMessage title="Can't reach the room.">{lookup.message}</RoomMessage>;
  if (lookup.state === "loading" || !hydrated) return <div className="min-h-dvh bg-paper" />;
  return <PhoneSession room={lookup.room} />;
}

function PhoneSession({ room }: { room: Room }) {
  const [self, setSelf] = useState<PresenceMeta | null>(null);
  const [mode, setMode] = useState<Mode>(room.mode);
  const { status, players, screenOnline, send, on } = useRoom(room.code, self);
  useWakeLock(Boolean(self));

  useEffect(() => on("mode:set", (e) => setMode(e.mode)), [on]);

  // Every (re)connect: ask the screen for the current state.
  useEffect(() => {
    if (status === "live") send("state:request", {});
  }, [status, send]);

  function join(name: string) {
    saveName(name);
    setSelf({ id: getPlayerId(), name, team: null, device: "phone", joinedAt: Date.now() });
  }

  return (
    <main className="relative flex min-h-dvh flex-col bg-paper px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <span className="font-display tabular text-xl font-semibold tracking-[0.2em] text-ink">{room.code}</span>
        {self && (
          <span className="flex items-center gap-2 text-sm text-ink-soft">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                background:
                  status === "live" ? "var(--sage)" : status === "error" ? "var(--terracotta)" : "var(--amber)",
              }}
            />
            {status === "live" ? `${players.length} here` : status === "error" ? "Reconnecting…" : "Connecting…"}
          </span>
        )}
      </header>

      {self && <ConnectionBanner status={status} />}
      <AnimatePresence mode="wait">
        {!self ? (
          <motion.div
            key="join"
            exit={{ y: -40, opacity: 0 }}
            transition={spring.base}
            className="flex flex-1 flex-col"
          >
            <Join onJoin={join} />
          </motion.div>
        ) : mode === "wall" ? (
          <motion.div
            key="wall"
            initial={{ x: "60%", opacity: 0, rotate: 3 }}
            animate={{ x: 0, opacity: 1, rotate: 0 }}
            exit={{ x: "-60%", opacity: 0, rotate: -3 }}
            transition={spring.base}
            className="flex flex-1 flex-col pt-4"
          >
            <PhotoThrower roomId={room.id} name={self.name} send={send} />
          </motion.div>
        ) : mode === "shake" ? (
          <motion.div
            key="shake"
            initial={{ x: "60%", opacity: 0, rotate: 3 }}
            animate={{ x: 0, opacity: 1, rotate: 0 }}
            exit={{ x: "-60%", opacity: 0, rotate: -3 }}
            transition={spring.base}
            className="flex flex-1 flex-col pt-4"
          >
            <ShakeController
              self={self}
              players={players}
              onTeam={(team) => setSelf((s) => (s ? { ...s, team } : s))}
              send={send}
              on={on}
            />
          </motion.div>
        ) : mode === "potato" ? (
          <motion.div
            key="potato"
            initial={{ x: "60%", opacity: 0, rotate: 3 }}
            animate={{ x: 0, opacity: 1, rotate: 0 }}
            exit={{ x: "-60%", opacity: 0, rotate: -3 }}
            transition={spring.base}
            className="flex flex-1 flex-col pt-4"
          >
            <PotatoController self={self} players={players} send={send} on={on} />
          </motion.div>
        ) : (
          <motion.section
            key="waiting"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={spring.base}
            className="relative flex flex-1 flex-col items-center justify-center text-center"
          >
            <DoodleLayer
              tone="paper"
              spots={[
                { kind: "scribbles", className: "right-[2%] top-[4%] w-[26%] opacity-70" },
                { kind: "plant", className: "bottom-[1%] left-[2%] w-[20%]" },
                { kind: "cat", className: "bottom-[1%] right-[2%] w-[34%]" },
              ]}
            />
            <motion.div
              initial={{ rotate: -10, scale: 0.8 }}
              animate={{ rotate: -3, scale: 1 }}
              transition={spring.drop}
              className="relative bg-polaroid px-8 pb-5 pt-8 shadow-[var(--shadow-card)]"
            >
              <span
                aria-hidden
                className="absolute left-1/2 top-2 h-4 w-4 -translate-x-1/2 rounded-full bg-terracotta shadow-[0_2px_2px_rgba(43,28,18,.4)]"
              />
              <span className="block text-xs font-semibold uppercase tracking-[0.2em] text-ink-soft">
                Hello, I&apos;m
              </span>
              <span className="block font-hand text-5xl leading-tight text-ink">{self.name}</span>
            </motion.div>

            <h1 className="font-display mt-10 text-3xl font-semibold tracking-tight text-ink">
              You&apos;re in.
            </h1>
            <p className="mt-3 max-w-[18rem] text-base leading-relaxed text-ink-soft">
              {mode === "lobby"
                ? screenOnline
                  ? "Look up at the big screen. The host picks the game."
                  : "Waiting for the big screen to wake up…"
                : `${MODE_LABELS[mode]} is starting. Hang tight.`}
            </p>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}
