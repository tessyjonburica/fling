import Link from "next/link";
import type { ReactNode } from "react";

/** Full-page friendly message: missing room, errors, loading. */
export function RoomMessage({
  title,
  children,
  dark = false,
  action = true,
}: {
  title: string;
  children?: ReactNode;
  dark?: boolean;
  action?: boolean;
}) {
  return (
    <main
      className={`flex min-h-dvh flex-col items-center justify-center px-6 text-center ${dark ? "night" : "bg-paper"}`}
    >
      <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-6xl">{title}</h1>
      {children && (
        <p className={`mt-4 max-w-md text-lg ${dark ? "text-paper/70" : "text-ink-soft"}`}>{children}</p>
      )}
      {action && (
        <Link
          href="/"
          className={`mt-8 text-base font-semibold underline decoration-amber decoration-2 underline-offset-4 ${dark ? "text-paper" : "text-ink"}`}
        >
          Back to the start
        </Link>
      )}
    </main>
  );
}
