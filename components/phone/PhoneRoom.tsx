"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useHostEngine } from "@/components/host/useHostEngine";
import { HostBar } from "@/components/phone/HostBar";
import { Join } from "@/components/phone/Join";
import { PhoneWall } from "@/components/phone/PhoneWall";
import { RemoteLobby } from "@/components/phone/RemoteLobby";
import { useWall } from "@/components/screen/PhotoWall";
import { PaperButton } from "@/components/ui/PaperButton";
import { PhotoThrower } from "@/components/phone/PhotoThrower";
import { PotatoController } from "@/components/phone/PotatoController";
import { ShakeController } from "@/components/phone/ShakeController";
import { ConnectionBanner } from "@/components/ui/ConnectionBanner";
import { DoodleLayer } from "@/components/doodles/Doodles";
import { RoomMessage } from "@/components/ui/RoomMessage";
import { type Mode } from "@/lib/config";
import { getHostSecret, getPlayerId, isRemoteRoom, markRemoteRoom, saveName } from "@/lib/identity";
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
        Double-check the letters. Rooms close after a day.
      </RoomMessage>
    );
  if (lookup.state === "error") return <RoomMessage title="Can't reach the room.">{lookup.message}</RoomMessage>;
  if (lookup.state === "loading" || !hydrated) return <div className="min-h-dvh bg-paper" />;
  return <PhoneSession room={lookup.room} />;
}

function PhoneSession({ room }: { room: Room }) {
  const [hostSecret] = useState(() => getHostSecret(room.code));
  // In a phones-only room, the phone that started it runs the room and plays.
  const [hosting] = useState(() => Boolean(getHostSecret(room.code)) && isRemoteRoom(room.code));
  const [remoteSeen, setRemoteSeen] = useState(() => isRemoteRoom(room.code));
  const [self, setSelf] = useState<PresenceMeta | null>(null);
  const [mode, setModeState] = useState<Mode>(room.mode);
  // Wall mode has two tabs; null means "the default for this room".
  const [tab, setTab] = useState<"throw" | "wall" | null>(null);
  const modeRef = useRef(mode);
  const { status, members, players, screenOnline, send, on } = useRoom(room.code, self);
  useWakeLock(Boolean(self));

  const host = members.find((m) => m.hosting) ?? null;
  const remote = hosting || remoteSeen || Boolean(host);
  const roomRunning = remote ? Boolean(host) : screenOnline;

  const setMode = useCallback((m: Mode) => {
    if (m !== modeRef.current) setTab(null);
    modeRef.current = m;
    setModeState(m);
  }, []);

  useEffect(
    () =>
      on("mode:set", (e) => {
        setMode(e.mode);
        if (e.remote) setRemoteSeen(true);
      }),
    [on, setMode],
  );
  useEffect(() => {
    if (remote) markRemoteRoom(room.code);
  }, [remote, room.code]);

  // Every (re)connect: ask whoever runs the room for the current state.
  useEffect(() => {
    if (status === "live") send("state:request", {});
  }, [status, send]);

  const wall = useWall(room.code, on, mode === "wall");
  const engine = useHostEngine({
    code: room.code,
    mode,
    setMode,
    on,
    send,
    players,
    hostSecret,
    enabled: hosting,
    remote: true,
  });

  function join(name: string) {
    saveName(name);
    setSelf({
      id: getPlayerId(),
      name,
      team: null,
      device: "phone",
      joinedAt: Date.now(),
      ...(hosting ? { hosting: true } : {}),
    });
  }

  const hostName = host?.name ?? null;
  const shakeHint = !remote
    ? "The host starts the round from the big screen."
    : hosting
      ? "Start the round from your host controls below."
      : `${hostName ?? "The host"} starts the round.`;
  const potatoHint = !remote
    ? "The host lights the fuse from the big screen."
    : hosting
      ? "Light the fuse from your host controls below."
      : `${hostName ?? "The host"} lights the fuse.`;
  const wallTab = tab ?? (remote ? "wall" : "throw");

  const slide = {
    initial: { x: "60%", opacity: 0, rotate: 3 },
    animate: { x: 0, opacity: 1, rotate: 0 },
    exit: { x: "-60%", opacity: 0, rotate: -3 },
    transition: spring.base,
  };

  return (
    <main className="relative flex min-h-dvh flex-col bg-paper px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2">
          <span className="font-display tabular text-xl font-semibold tracking-[0.2em] text-ink">{room.code}</span>
          {remote && (
            <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-ink-soft">
              Phones only
            </span>
          )}
        </span>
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
      {self && remote && !hosting && !host && status === "live" && mode !== "lobby" && (
        <p role="status" className="mt-3 rounded-[var(--radius-card)] bg-amber/30 px-4 py-2 text-sm font-medium text-ink">
          Waiting for the host&apos;s phone to come back…
        </p>
      )}
      <AnimatePresence mode="wait">
        {!self ? (
          <motion.div
            key="join"
            exit={{ y: -40, opacity: 0 }}
            transition={spring.base}
            className="flex flex-1 flex-col"
          >
            <Join onJoin={join} hosting={hosting} />
          </motion.div>
        ) : mode === "wall" ? (
          <motion.div key="wall" {...slide} className="flex min-h-0 flex-1 flex-col pt-3">
            <WallTabs tab={wallTab} onTab={setTab} count={wall.photos.length} />
            <div className={wallTab === "throw" ? "flex flex-1 flex-col pt-2" : "hidden"}>
              <PhotoThrower
                roomId={room.id}
                name={self.name}
                send={send}
                remote={remote}
                onSeeWall={() => setTab("wall")}
              />
            </div>
            <div className={wallTab === "wall" ? "flex min-h-0 flex-1 flex-col pt-3" : "hidden"}>
              <PhoneWall code={room.code} wall={wall} onThrow={() => setTab("throw")} />
            </div>
          </motion.div>
        ) : mode === "shake" ? (
          <motion.div key="shake" {...slide} className="flex flex-1 flex-col pt-4">
            <ShakeController
              self={self}
              players={players}
              onTeam={(team) => setSelf((s) => (s ? { ...s, team } : s))}
              send={send}
              on={on}
              remote={remote}
              startHint={shakeHint}
            />
          </motion.div>
        ) : mode === "potato" ? (
          <motion.div key="potato" {...slide} className="flex flex-1 flex-col pt-4">
            <PotatoController self={self} players={players} send={send} on={on} remote={remote} startHint={potatoHint} />
          </motion.div>
        ) : remote ? (
          <motion.div key="remote-lobby" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring.base} className="flex flex-1 flex-col">
            <RemoteLobby code={room.code} self={self} players={players} hostName={hostName} isHost={hosting} />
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
              {roomRunning
                ? "Look up at the big screen. The host picks the game."
                : "Waiting for the big screen to wake up…"}
            </p>
          </motion.section>
        )}
      </AnimatePresence>

      {self && hosting && (
        <HostBar mode={mode} onMode={(m) => void engine.switchMode(m)} action={<HostAction mode={mode} engine={engine} players={players} />} />
      )}

      <AnimatePresence>
        {engine.notice && (
          <motion.p
            role="status"
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            className="fixed left-1/2 top-5 z-50 -translate-x-1/2 bg-polaroid px-5 py-3 text-ink shadow-[var(--shadow-card)]"
          >
            {engine.notice}
          </motion.p>
        )}
      </AnimatePresence>
    </main>
  );
}

function WallTabs({ tab, onTab, count }: { tab: "throw" | "wall"; onTab: (t: "throw" | "wall") => void; count: number }) {
  const tabs = [
    { id: "throw" as const, label: "Throw a photo" },
    { id: "wall" as const, label: `See the wall${count ? ` (${count})` : ""}` },
  ];
  return (
    <div role="tablist" aria-label="Photo Wall" className="grid grid-cols-2 gap-1 rounded-full bg-paper-deep p-1">
      {tabs.map((t) => {
        const active = t.id === tab;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onTab(t.id)}
            className={`relative h-10 rounded-full text-sm font-semibold ${active ? "text-ink" : "text-ink-soft"}`}
          >
            {active && (
              <motion.span layoutId="wall-tab" className="absolute inset-0 rounded-full bg-polaroid shadow-[var(--shadow-sm)]" transition={spring.base} />
            )}
            <span className="relative">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The one button the host needs right now, if any. */
function HostAction({
  mode,
  engine,
  players,
}: {
  mode: Mode;
  engine: ReturnType<typeof useHostEngine>;
  players: PresenceMeta[];
}) {
  if (mode === "shake") {
    const phase = engine.shake.state.phase;
    if (phase !== "ready" && phase !== "done") return null;
    const ready = players.some((p) => p.team === "a") && players.some((p) => p.team === "b");
    return (
      <div className="flex flex-col items-stretch">
        <PaperButton onClick={engine.shake.start} disabled={!ready}>
          {phase === "done" ? "Play again" : "Start round"}
        </PaperButton>
        {!ready && <p className="mt-1.5 text-center text-sm text-ink-soft">Both teams need someone first.</p>}
      </div>
    );
  }
  if (mode === "potato") {
    const phase = engine.potato.view.phase;
    if (phase !== "waiting" && phase !== "done") return null;
    const ready = players.length >= 2;
    return (
      <div className="flex flex-col items-stretch">
        <PaperButton tone="terracotta" onClick={engine.potato.start} disabled={!ready}>
          {phase === "done" ? "Play again" : "Light the fuse"}
        </PaperButton>
        {!ready && <p className="mt-1.5 text-center text-sm text-ink-soft">Needs at least two players.</p>}
      </div>
    );
  }
  return null;
}
