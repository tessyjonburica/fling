"use client";

import { type Mode } from "@/lib/config";
import { fromDb, type DbScoreRow, type RecordRound, type ScoreRow } from "@/lib/scores";
import { getBrowserSupabase } from "@/lib/supabase/client";

export type Room = { id: string; code: string; mode: Mode; expires_at: string };

/** Looks up a live room by code through the `get_room` RPC (anon-safe). */
export async function fetchRoom(code: string): Promise<Room | null> {
  const { data, error } = await getBrowserSupabase().rpc("get_room", { p_code: code });
  if (error) throw error;
  const rows = (data ?? []) as Room[];
  return rows[0] ?? null;
}

export async function createRoom(): Promise<{ code: string; hostSecret: string }> {
  const res = await fetch("/api/rooms", { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Couldn't start a room");
  return body;
}

export function joinUrl(code: string): string {
  const origin =
    process.env.NEXT_PUBLIC_APP_URL || (typeof window === "undefined" ? "" : window.location.origin);
  return `${origin.replace(/\/$/, "")}/play/${code}`;
}

export async function setRoomMode(code: string, mode: Mode, hostSecret: string): Promise<void> {
  const res = await fetch(`/api/rooms/${code}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", "x-host-secret": hostSecret },
    body: JSON.stringify({ mode }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Couldn't switch modes");
  }
}

/** Host-only: close the room for everyone. */
export async function endRoom(code: string, hostSecret: string): Promise<void> {
  const res = await fetch(`/api/rooms/${code}`, {
    method: "DELETE",
    headers: { "x-host-secret": hostSecret },
  });
  if (!res.ok && res.status !== 404) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Couldn't end the room");
  }
}

/** The room scoreboard, through the `get_room_scores` RPC (anon-safe). */
export async function fetchScores(code: string): Promise<ScoreRow[]> {
  const { data, error } = await getBrowserSupabase().rpc("get_room_scores", { p_code: code });
  if (error) throw error;
  return ((data ?? []) as DbScoreRow[]).map(fromDb);
}

/** Host-only: give each winner of a finished round a point. Returns the new standings. */
export async function recordRound(code: string, round: RecordRound, hostSecret: string): Promise<ScoreRow[]> {
  const res = await fetch(`/api/rooms/${code}/scores`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-host-secret": hostSecret },
    body: JSON.stringify(round),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Couldn't save the score");
  return body.scores as ScoreRow[];
}
