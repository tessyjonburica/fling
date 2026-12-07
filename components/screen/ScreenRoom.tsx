"use client";

import { DownloadSimple, FileZip } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { ControlDock } from "@/components/screen/ControlDock";
import { Lobby } from "@/components/screen/Lobby";
import { PhotoWall, useWall } from "@/components/screen/PhotoWall";
import { PotatoSpectator, usePotatoGame } from "@/components/screen/PotatoSpectator";
import { ShakeBattle, useShakeGame } from "@/components/screen/ShakeBattle";
import { ConnectionBanner } from "@/components/ui/ConnectionBanner";
import { RoomMessage } from "@/components/ui/RoomMessage";
import { type Mode } from "@/lib/config";
import { getHostSecret } from "@/lib/identity";
import { downloadAllPhotos, downloadCollage } from "@/lib/image/collage";
import { spring } from "@/lib/motion/springs";
import { useWakeLock } from "@/lib/motion/useWakeLock";
import { useAudioUnlock, useSoundOnChange } from "@/lib/use-sound";
import type { PresenceMeta } from "@/lib/realtime/events";
import { useRoom } from "@/lib/realtime/useRoom";
import { setRoomMode, type Room } from "@/lib/rooms";
import { useHydrated } from "@/lib/use-hydrated";
import { useRoomLookup } from "@/lib/use-room-lookup";

export function ScreenRoom({ code }: { code: string }) {
  const lookup = useRoomLookup(code);
  const hydrated = useHydrated();

  if (lookup.state === "missing")
    return (
      <RoomMessage dark title="This room has gone cold.">
        Rooms last a day. Start a fresh one and get everyone back in.
      </RoomMessage>
    );
  if (lookup.state === "error")
    return (
      <RoomMessage dark title="Lamp's flickering.">
        {lookup.message}
      </RoomMessage>
    );
  if (lookup.state === "loading" || !hydrated) return <div className="night min-h-dvh" />;
  return <LiveScreen room={lookup.room} />;
}

/** A sheet of paper sliding in from the right and off to the left. */
const pageTurn = {
  initial: { x: "100%", rotate: 4, opacity: 0.6 },
  animate: { x: "0%", rotate: 0, opacity: 1 },
  exit: { x: "-100%", rotate: -4, opacity: 0.6 },
};

function LiveScreen({ room }: { room: Room }) {
  const [self] = useState<PresenceMeta>(() => ({
    id: `screen-${crypto.randomUUID()}`,
    name: "Big screen",
    team: null,
    device: "screen",
    joinedAt: Date.now(),
  }));
  const [hostSecret] = useState(() => getHostSecret(room.code));
  const [mode, setMode] = useState<Mode>(room.mode);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "collage" | "zip">(null);
  const { status, players, send, on } = useRoom(room.code, self);
  const wall = useWall(room.code, on, mode === "wall");
  const shake = useShakeGame(on, send, players, mode === "shake");
  const potato = usePotatoGame(on, send, players, mode === "potato");
  useWakeLock();
  useAudioUnlock();

  // Sounds follow the game state (the screen is the only one that plays them).
  useSoundOnChange(players.length, (a, b) => (b > a ? "pop" : null));
  useSoundOnChange(mode === "wall" ? wall.photos.length : -1, (a, b) => (a >= 0 && b === a + 1 ? "thud" : null));
  const sh = shake.state;
  const shakeKey =
    mode !== "shake"
      ? "off"
      : sh.phase === "countdown" && sh.countdownEndsAt && sh.lastTick
        ? `c${Math.ceil((sh.countdownEndsAt - sh.lastTick) / 1000)}`
        : `${sh.phase}:${sh.winner ?? ""}`;
  useSoundOnChange(shakeKey, (_, k) =>
    k.startsWith("c") ? "tick" : k === "live:" ? "go" : k.startsWith("done:") && k !== "done:" ? "cheer" : null,
  );
  const pv = potato.view;
  const potatoKey = mode !== "potato" ? "off" : `${pv.phase}:${pv.phase === "live" ? pv.holder : (pv.out.at(-1) ?? "")}`;
  useSoundOnChange(potatoKey, (a, b) => {
    if (b.startsWith("exploded")) return "boom";
    if (b.startsWith("done")) return "cheer";
    if (b.startsWith("live") && a.startsWith("live")) return "whoosh";
    if (b.startsWith("live")) return "go";
    return null;
  });

  // The screen is the source of truth: whenever a phone (re)connects and
  // asks, tell it what's going on.
  const currentShake = shake.current;
  const currentPotato = potato.current;
  useEffect(
    () =>
      on("state:request", () => {
        send("mode:set", { mode });
        if (mode === "shake") send("shake:state", currentShake());
        if (mode === "potato") send("potato:state", currentPotato());
      }),
    [on, send, mode, currentShake, currentPotato],
  );

  const switchMode = useCallback(
    async (next: Mode) => {
      if (!hostSecret) return;
      const prev = mode;
      setMode(next);
      send("mode:set", { mode: next });
      try {
        await setRoomMode(room.code, next, hostSecret);
      } catch (e) {
        setMode(prev);
        send("mode:set", { mode: prev });
        setNotice(e instanceof Error ? e.message : "Couldn't switch games");
        setTimeout(() => setNotice(null), 4000);
      }
    },
    [hostSecret, mode, room.code, send],
  );

  async function run(kind: "collage" | "zip") {
    setBusy(kind);
    try {
      if (kind === "collage") await downloadCollage(room.code, wall.photos, wall.placements);
      else await downloadAllPhotos(room.code, wall.photos);
    } finally {
      setBusy(null);
    }
  }

  const wallActions =
    mode === "wall" && wall.photos.length > 0 ? (
      <>
        <DockAction onClick={() => run("collage")} disabled={busy !== null} label="Download collage">
          <DownloadSimple size={20} />
        </DockAction>
        <DockAction onClick={() => run("zip")} disabled={busy !== null} label="Download all photos">
          <FileZip size={20} />
        </DockAction>
      </>
    ) : null;

  return (
    <div className="night relative min-h-dvh overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={mode}
          variants={pageTurn}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ ...spring.base, stiffness: 180, damping: 26 }}
          className="night absolute inset-0 origin-bottom overflow-y-auto shadow-[var(--shadow-lift)]"
        >
          {mode === "wall" ? (
            <PhotoWall code={room.code} wall={wall} />
          ) : mode === "shake" ? (
            <ShakeBattle state={shake.state} players={players} onStart={shake.start} canStart={Boolean(hostSecret)} />
          ) : mode === "potato" ? (
            <PotatoSpectator
              view={potato.view}
              players={players}
              nameOf={potato.nameOf}
              onStart={potato.start}
              canStart={Boolean(hostSecret)}
            />
          ) : (
            <Lobby code={room.code} players={players} />
          )}
        </motion.div>
      </AnimatePresence>

      <ConnectionBanner status={status} />
      <ControlDock
        code={room.code}
        mode={mode}
        status={status}
        onMode={switchMode}
        canSwitch={Boolean(hostSecret)}
        actions={wallActions}
      />

      <AnimatePresence>
        {notice && (
          <motion.p
            role="status"
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            className="fixed left-1/2 top-5 z-50 -translate-x-1/2 bg-polaroid px-5 py-3 text-ink shadow-[var(--shadow-card)]"
          >
            {notice}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function DockAction({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className="grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink disabled:opacity-40"
    >
      {children}
      <span className="sr-only">{label}</span>
    </button>
  );
}
