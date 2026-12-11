"use client";

import { DownloadSimple, Trophy } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { ControlDock } from "@/components/screen/ControlDock";
import { Lobby } from "@/components/screen/Lobby";
import { PhotoWall, useWall } from "@/components/screen/PhotoWall";
import { PotatoSpectator } from "@/components/screen/PotatoSpectator";
import { ScorePanel } from "@/components/screen/ScorePanel";
import { ShakeBattle } from "@/components/screen/ShakeBattle";
import { useHostEngine } from "@/components/host/useHostEngine";
import { ConnectionBanner } from "@/components/ui/ConnectionBanner";
import { PaperButton } from "@/components/ui/PaperButton";
import { Sheet } from "@/components/ui/Sheet";
import { RoomMessage } from "@/components/ui/RoomMessage";
import { type Mode } from "@/lib/config";
import { forgetRoom, getHostSecret } from "@/lib/identity";
import { downloadCollage } from "@/lib/image/collage";
import { spring } from "@/lib/motion/springs";
import { useWakeLock } from "@/lib/motion/useWakeLock";
import { useAudioUnlock, useSoundOnChange } from "@/lib/use-sound";
import type { PresenceMeta } from "@/lib/realtime/events";
import { useRoom } from "@/lib/realtime/useRoom";
import { endRoom, fetchRoom, type Room } from "@/lib/rooms";
import { useHydrated } from "@/lib/use-hydrated";
import { useRoomLookup } from "@/lib/use-room-lookup";
import { useScores } from "@/lib/use-scores";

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
  const [busy, setBusy] = useState<null | "collage">(null);
  const { status, players, send, on, leave } = useRoom(room.code, self);
  const [ended, setEnded] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);
  const closeConfirm = useCallback(() => {
    setConfirmEnd(false);
    setEndError(null);
  }, []);
  const wall = useWall(room.code, on, mode === "wall");
  const { shake, potato, switchMode, notice } = useHostEngine({
    code: room.code,
    mode,
    setMode,
    on,
    send,
    players,
    hostSecret,
    enabled: true,
    remote: false,
  });
  const scores = useScores(room.code, on, status);
  // The scoreboard pops up after each scored round and tucks itself away
  // again, unless the host opened it from the dock.
  const [scoresOpen, setScoresOpen] = useState<null | "auto" | "pinned">(null);
  // It waits a beat so the winner gets their moment first.
  const [scoresRound, setScoresRound] = useState(0);
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout> | undefined;
    const off = on("scores:state", () => {
      clearTimeout(wait);
      wait = setTimeout(() => {
        setScoresOpen((o) => o ?? "auto");
        setScoresRound((n) => n + 1);
      }, 3500);
    });
    return () => {
      off();
      clearTimeout(wait);
    };
  }, [on]);
  useEffect(() => {
    if (scoresOpen !== "auto") return;
    const t = setTimeout(() => setScoresOpen(null), 10000);
    return () => clearTimeout(t);
  }, [scoresOpen, scoresRound]);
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

  // Someone with the host key ended the room from a phone. Trust the server.
  useEffect(
    () =>
      on("room:end", () => {
        void fetchRoom(room.code)
          .then((r) => !r && setEnded(true))
          .catch(() => {});
      }),
    [on, room.code],
  );

  async function end() {
    if (!hostSecret) return;
    setEnding(true);
    setEndError(null);
    try {
      await endRoom(room.code, hostSecret);
      send("room:end", {});
      forgetRoom(room.code);
      await leave();
      setEnded(true);
    } catch (e) {
      setEndError(e instanceof Error ? e.message : "Couldn't end the room");
      setEnding(false);
    }
  }

  async function run(kind: "collage") {
    setBusy(kind);
    try {
      await downloadCollage(room.code, wall.photos);
    } finally {
      setBusy(null);
    }
  }

  const dockActions = (
    <>
      {mode === "wall" && wall.photos.length > 0 && (
        <DockAction onClick={() => run("collage")} disabled={busy !== null} label="Download collage">
          <DownloadSimple size={20} />
        </DockAction>
      )}
      <DockAction
        onClick={() => setScoresOpen((o) => (o ? null : "pinned"))}
        label={scoresOpen ? "Hide scores" : "Show scores"}
        pressed={Boolean(scoresOpen)}
      >
        <Trophy size={20} weight={scoresOpen ? "fill" : "regular"} />
      </DockAction>
    </>
  );

  if (ended)
    return (
      <RoomMessage dark title="That's a wrap.">
        The room is closed and everyone&apos;s phone has gone back to the start.
      </RoomMessage>
    );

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
            <Lobby code={room.code} players={players} scores={scores.rows} />
          )}
        </motion.div>
      </AnimatePresence>

      <ScorePanel open={Boolean(scoresOpen)} rows={scores.rows} gains={scores.gains} onClose={() => setScoresOpen(null)} />
      <ConnectionBanner status={status} />
      <ControlDock
        code={room.code}
        mode={mode}
        status={status}
        onMode={switchMode}
        canSwitch={Boolean(hostSecret)}
        actions={dockActions}
        onEnd={hostSecret ? () => setConfirmEnd(true) : undefined}
      />

      <Sheet open={confirmEnd} onClose={closeConfirm} title="End the room for everyone?" busy={ending}>
        <p className="mt-2 text-base leading-snug text-ink-soft">
          Every phone goes back to the start and this code stops working.
          {wall.photos.length > 0 && " The wall goes too, so download the collage first if you want it."}
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <PaperButton tone="terracotta" onClick={end} disabled={ending}>
            {ending ? "Ending…" : "End room"}
          </PaperButton>
          <button
            type="button"
            onClick={closeConfirm}
            disabled={ending}
            className="h-11 text-base font-semibold text-ink underline decoration-amber decoration-2 underline-offset-4 disabled:opacity-50"
          >
            Keep playing
          </button>
        </div>
        {endError && (
          <p role="alert" className="mt-2 text-center text-sm font-medium text-terracotta">
            {endError}
          </p>
        )}
      </Sheet>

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
  pressed,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-pressed={pressed}
      className="grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-paper-deep hover:text-ink disabled:opacity-40"
    >
      {children}
      <span className="sr-only">{label}</span>
    </button>
  );
}
