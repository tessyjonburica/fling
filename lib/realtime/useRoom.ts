"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";
import {
  BROADCAST_EVENT,
  parseRoomEvent,
  presenceSchema,
  type PresenceMeta,
  type RoomEventOf,
  type RoomEventPayload,
  type RoomEventType,
} from "./events";

export type RoomStatus = "connecting" | "live" | "error";

type Handler = (event: never) => void;

/**
 * Joins the `room:{code}` channel, tracks `self` in presence, and gives typed
 * `send` / `on` helpers. Pass `self = null` to stay disconnected (e.g. before a
 * phone has picked a name).
 */
export function useRoom(code: string, self: PresenceMeta | null) {
  const [members, setMembers] = useState<PresenceMeta[]>([]);
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const channelRef = useRef<RealtimeChannel | null>(null);
  const handlersRef = useRef(new Map<RoomEventType, Set<Handler>>());
  const selfRef = useRef(self);
  const liveRef = useRef(false);

  useEffect(() => {
    selfRef.current = self;
  });

  const selfId = self?.id ?? null;
  const selfKey = self ? `${self.name}|${self.team}|${self.device}` : null;

  // Connect once per (room, identity).
  useEffect(() => {
    if (!selfId) return;
    const supabase = getBrowserSupabase();
    const channel = supabase.channel(`room:${code}`, {
      config: { presence: { key: selfId }, broadcast: { self: false } },
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const list: PresenceMeta[] = [];
      for (const metas of Object.values(state)) {
        // A device with two tabs shows up twice under one key; take the first.
        const parsed = presenceSchema.safeParse(metas[0]);
        if (parsed.success) list.push(parsed.data);
      }
      list.sort((a, b) => a.joinedAt - b.joinedAt);
      setMembers(list);
    });

    channel.on("broadcast", { event: BROADCAST_EVENT }, ({ payload }) => {
      const event = parseRoomEvent(payload);
      if (!event) return;
      handlersRef.current.get(event.type)?.forEach((h) => (h as (e: typeof event) => void)(event));
    });

    channel.subscribe(async (s) => {
      if (s === "SUBSCRIBED") {
        liveRef.current = true;
        setStatus("live");
        if (selfRef.current) await channel.track(selfRef.current);
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
        liveRef.current = false;
        setStatus("error");
      } else if (s === "CLOSED") {
        liveRef.current = false;
        setStatus("connecting");
      }
    });

    channelRef.current = channel;
    return () => {
      liveRef.current = false;
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [code, selfId]);

  // Re-track when name/team changes, without reconnecting.
  useEffect(() => {
    const channel = channelRef.current;
    if (channel && liveRef.current && selfRef.current) void channel.track(selfRef.current);
  }, [selfKey]);

  const send = useCallback(<T extends RoomEventType>(type: T, payload: RoomEventPayload<T>) => {
    const channel = channelRef.current;
    const me = selfRef.current;
    if (!channel || !me) return;
    void channel.send({
      type: "broadcast",
      event: BROADCAST_EVENT,
      payload: { ...payload, type, from: me.id, ts: Date.now() },
    });
  }, []);

  const on = useCallback(
    <T extends RoomEventType>(type: T, handler: (event: RoomEventOf<T>) => void) => {
      const map = handlersRef.current;
      if (!map.has(type)) map.set(type, new Set());
      const set = map.get(type)!;
      set.add(handler as Handler);
      return () => {
        set.delete(handler as Handler);
      };
    },
    [],
  );

  const players = members.filter((m) => m.device === "phone");
  const screenOnline = members.some((m) => m.device === "screen");

  return { status, members, players, screenOnline, send, on };
}
