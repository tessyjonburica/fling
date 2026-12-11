"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomEventOf } from "@/lib/realtime/events";
import type { RoomStatus } from "@/lib/realtime/useRoom";
import { fetchScores } from "@/lib/rooms";
import type { ScoreRow } from "@/lib/scores";

type On = <T extends "scores:state">(type: T, handler: (e: RoomEventOf<T>) => void) => () => void;

/**
 * The room's scoreboard on this device: loaded from the database whenever the
 * connection comes up, then kept current by the host's `scores:state`
 * broadcasts. `gains` holds who just won points, for a few seconds.
 */
export function useScores(code: string, on: On, status: RoomStatus) {
  const [rows, setRows] = useState<ScoreRow[]>([]);
  const [gains, setGains] = useState<Record<string, number>>({});
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  });
  // A broadcast is always newer than a fetch that started before it.
  const version = useRef(0);

  useEffect(() => {
    if (status !== "live") return;
    const asked = version.current;
    let cancelled = false;
    fetchScores(code)
      .then((r) => {
        if (!cancelled && version.current === asked) setRows(r);
      })
      .catch(() => {
        // Scores are a nice-to-have; the next round's broadcast fills them in.
      });
    return () => {
      cancelled = true;
    };
  }, [code, status]);

  useEffect(() => {
    let clear: ReturnType<typeof setTimeout> | undefined;
    const off = on("scores:state", (e) => {
      version.current++;
      const before = new Map(rowsRef.current.map((r) => [r.id, r.points]));
      const next: Record<string, number> = {};
      for (const r of e.rows) {
        const d = r.points - (before.get(r.id) ?? 0);
        if (d > 0) next[r.id] = d;
      }
      rowsRef.current = e.rows;
      setRows(e.rows);
      setGains(next);
      clearTimeout(clear);
      clear = setTimeout(() => setGains({}), 4000);
    });
    return () => {
      off();
      clearTimeout(clear);
    };
  }, [on]);

  return { rows, gains };
}
