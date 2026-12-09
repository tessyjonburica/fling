"use client";

import { motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { PaperButton } from "@/components/ui/PaperButton";
import { MAX_NAME_LENGTH } from "@/lib/config";
import { getSavedName } from "@/lib/identity";
import { spring } from "@/lib/motion/springs";

export function Join({ onJoin, hosting = false }: { onJoin: (name: string) => void; hosting?: boolean }) {
  const [name, setName] = useState(getSavedName);
  const trimmed = name.trim();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (trimmed) onJoin(trimmed);
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col justify-center">
      {hosting && (
        <p className="mb-4 w-fit rotate-[-1.5deg] bg-amber px-3 py-1 text-sm font-semibold text-ink shadow-[var(--shadow-sm)]">
          Your room is ready. You&apos;re the host.
        </p>
      )}
      <motion.h1
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={spring.soft}
        className="font-display text-4xl font-semibold leading-tight tracking-tight text-ink"
      >
        What should we call you?
      </motion.h1>
      <p className="mt-2 text-base text-ink-soft">It goes on your name tag. Keep it short.</p>

      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, MAX_NAME_LENGTH))}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="nickname"
        enterKeyHint="go"
        placeholder="Your name"
        aria-label="Your name"
        className="mt-8 h-16 w-full rounded-[var(--radius-card)] border-2 border-paper-deep bg-polaroid px-5 text-2xl font-semibold text-ink shadow-[var(--shadow-sm)] outline-none placeholder:font-normal placeholder:text-ink-soft/60 focus:border-amber"
      />

      <PaperButton type="submit" size="lg" disabled={!trimmed} className="mt-6 w-full">
        I&apos;m in
      </PaperButton>
    </form>
  );
}
