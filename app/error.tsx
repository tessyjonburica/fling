"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-6 text-center">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-6xl">Something tipped over.</h1>
      <p className="mt-4 max-w-md text-lg text-ink-soft">
        A glitch on our side, not yours. Give it another go; your room is still there.
      </p>
      <div className="mt-8 flex items-center gap-6">
        <button
          type="button"
          onClick={retry}
          className="rounded-full border-b-4 border-black/20 bg-amber px-6 py-3 font-semibold text-ink"
        >
          Try again
        </button>
        <Link href="/" className="font-semibold text-ink underline decoration-amber decoration-2 underline-offset-4">
          Back to the start
        </Link>
      </div>
    </main>
  );
}
