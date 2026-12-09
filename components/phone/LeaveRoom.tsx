"use client";

import { SignOut } from "@phosphor-icons/react";
import { useCallback, useState } from "react";
import { PaperButton } from "@/components/ui/PaperButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * The phone's way out: a small "Leave" chip in the header that asks once.
 *  - player:      leave (your note comes off the board)
 *  - host-remote: end the room for everyone, or leave and hand hosting on
 *  - host-screen: this phone holds the host key of a big-screen room
 */
export type LeaveKind = "player" | "host-remote" | "host-screen";

export function LeaveRoom({
  kind,
  nextHost,
  onLeave,
  onEnd,
}: {
  kind: LeaveKind;
  /** Who takes over hosting if a phones-only host leaves (null: nobody else here). */
  nextHost: string | null;
  onLeave: () => Promise<void>;
  onEnd: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<null | "leave" | "end">(null);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => {
    setOpen(false);
    setError(null);
  }, []);

  async function run(what: "leave" | "end") {
    setBusy(what);
    setError(null);
    try {
      await (what === "end" ? onEnd() : onLeave());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(null);
    }
  }

  const alone = kind === "host-remote" && !nextHost;
  const title = kind === "player" ? "Leave the room?" : alone ? "End the room?" : "Leaving already?";
  const body =
    kind === "player"
      ? "Your note comes off the board. You can always scan back in."
      : kind === "host-remote"
        ? alone
          ? "You're the only one here, so this closes the room."
          : "You're hosting. Close the room for everyone, or slip out and let the next person run it."
        : "You started this room. Close it for everyone, or just take this phone out.";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 items-center gap-1.5 rounded-full border border-paper-deep bg-polaroid px-3 text-sm font-semibold text-ink shadow-[var(--shadow-sm)] active:translate-y-px"
      >
        <SignOut size={16} weight="bold" aria-hidden />
        Leave
      </button>

      <Sheet open={open} onClose={close} title={title} busy={busy !== null}>
        <p className="mt-2 text-base leading-snug text-ink-soft">{body}</p>
        <div className="mt-5 flex flex-col gap-2.5">
          {kind !== "player" && (
            <PaperButton tone="terracotta" onClick={() => run("end")} disabled={busy !== null}>
              {busy === "end" ? "Ending…" : alone ? "End room" : "End room for everyone"}
            </PaperButton>
          )}
          {!alone && (
            <PaperButton tone={kind === "player" ? "terracotta" : "paper"} onClick={() => run("leave")} disabled={busy !== null}>
              {busy === "leave"
                ? "Leaving…"
                : kind === "host-remote"
                  ? `Leave, ${nextHost} hosts`
                  : kind === "host-screen"
                    ? "Just leave"
                    : "Leave"}
            </PaperButton>
          )}
          <button
            type="button"
            onClick={close}
            disabled={busy !== null}
            className="h-11 text-base font-semibold text-ink underline decoration-amber decoration-2 underline-offset-4 disabled:opacity-50"
          >
            Stay
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-center text-sm font-medium text-terracotta">
            {error}
          </p>
        )}
      </Sheet>
    </>
  );
}
