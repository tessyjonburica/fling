"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PaperButton } from "@/components/ui/PaperButton";
import { APP_NAME, ROOM_CODE_LENGTH } from "@/lib/config";
import { saveHostSecret } from "@/lib/identity";
import { spring } from "@/lib/motion/springs";
import { isValidRoomCode, normalizeRoomCode } from "@/lib/room-code";
import { createRoom } from "@/lib/rooms";

const modes = [
  { title: "Photo Wall", note: "toss one in", color: "var(--amber)", rotate: -7 },
  { title: "Shake Battle", note: "shake it like you mean it", color: "var(--sage)", rotate: 4 },
  { title: "Hot Potato", note: "don't be holding it", color: "var(--terracotta)", rotate: -2 },
];

export function Landing() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setStarting(true);
    setError(null);
    try {
      const room = await createRoom();
      saveHostSecret(room.code, room.hostSecret);
      router.push(`/screen/${room.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start a room");
      setStarting(false);
    }
  }

  function join(e: FormEvent) {
    e.preventDefault();
    if (isValidRoomCode(code)) router.push(`/play/${code}`);
  }

  return (
    <main className="mx-auto grid overflow-x-clip min-h-dvh max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20 lg:px-12">
      <section>
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring.soft}
          className="font-display text-7xl font-semibold leading-[0.9] tracking-tight text-ink sm:text-8xl lg:text-9xl"
        >
          {APP_NAME}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.soft, delay: 0.08 }}
          className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft sm:text-xl"
        >
          Everyone grabs their phone. One big screen. Three games, no app to install.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.soft, delay: 0.16 }}
          className="mt-10 flex flex-col gap-8 sm:flex-row sm:items-end"
        >
          <div>
            <PaperButton size="lg" onClick={start} disabled={starting}>
              {starting ? "Warming up…" : "Start a room"}
            </PaperButton>
            <p className="mt-2 pl-2 text-sm text-ink-soft">Open this one on the big screen.</p>
          </div>

          <form onSubmit={join} className="flex flex-col">
            <label htmlFor="code" className="mb-2 pl-1 text-sm font-medium text-ink-soft">
              Got a code?
            </label>
            <div className="flex gap-2">
              <input
                id="code"
                value={code}
                onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                maxLength={ROOM_CODE_LENGTH}
                placeholder="ABCD"
                aria-label="Room code"
                className="font-display tabular h-14 w-36 rounded-[var(--radius-card)] border-2 border-paper-deep bg-polaroid px-4 text-center text-2xl font-semibold tracking-[0.3em] text-ink uppercase shadow-[var(--shadow-sm)] outline-none placeholder:text-paper-deep focus:border-amber"
              />
              <PaperButton tone="ink" size="lg" type="submit" disabled={!isValidRoomCode(code)}>
                Join
              </PaperButton>
            </div>
          </form>
        </motion.div>

        {error && (
          <p role="alert" className="mt-6 text-sm font-medium text-terracotta">
            {error}
          </p>
        )}
      </section>

      <section aria-label="Games" className="relative mx-auto aspect-[1/1.05] w-full max-w-[420px]">
        {modes.map((m, i) => (
          <motion.figure
            key={m.title}
            initial={{ opacity: 0, y: 120, rotate: m.rotate * 2 }}
            animate={{ opacity: 1, y: 0, rotate: m.rotate }}
            transition={{ ...spring.drop, delay: 0.2 + i * 0.12 }}
            whileHover={{ y: -8, rotate: m.rotate * 0.5 }}
            className="absolute w-[46%] max-w-[230px] bg-polaroid p-3 pb-10 shadow-[var(--shadow-card)]"
            style={{ left: `${4 + i * 24}%`, top: `${i * 22}%`, zIndex: i }}
          >
            <div className="aspect-square w-full" style={{ background: m.color }}>
              <div className="flex h-full items-start p-3">
                <span className="font-display max-w-[5ch] text-xl font-semibold leading-[0.95] text-paper sm:text-2xl">
                  {m.title}
                </span>
              </div>
            </div>
            <figcaption className="absolute bottom-2 left-4 whitespace-nowrap font-hand text-xl text-ink-soft">
              {m.note}
            </figcaption>
            {i !== 1 && (
              <span
                aria-hidden
                className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-[-4deg] bg-amber/50"
              />
            )}
          </motion.figure>
        ))}
      </section>
    </main>
  );
}
