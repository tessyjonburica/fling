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

const RETRY_MS = 6000;
const LONG_SLEEP_MS = 20000;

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
  // Bumped to tear down and rebuild the channel (e.g. after a phone wakes up).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    selfRef.current = self;
  });

  const selfId = self?.id ?? null;
  const selfKey = self ? `${self.name}|${self.team}|${self.device}|${self.hosting ? 1 : 0}` : null;

  // Connect once per (room, identity).
  useEffect(() => {
    if (!selfId) return;
    const supabase = getBrowserSupabase();
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let down = false;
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
        down = false;
        setStatus("live");
        if (selfRef.current) await channel.track(selfRef.current);
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
        liveRef.current = false;
        down = true;
        setStatus("error");
        // supabase-js retries on its own; if that stalls, start fresh.
        if (!retryTimer) retryTimer = setTimeout(() => !liveRef.current && setAttempt((a) => a + 1), RETRY_MS);
      } else if (s === "CLOSED") {
        liveRef.current = false;
        down = true;
        setStatus("connecting");
      }
    });

    channelRef.current = channel;
    // Phones drop sockets when locked or backgrounded. When the page comes
    // back (or the network returns) and we're not live, rebuild right away.
    // A long sleep can leave a socket that looks open but is dead, so rebuild
    // after one too.
    let hiddenAt = 0;
    const wake = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      const slept = hiddenAt > 0 && Date.now() - hiddenAt > LONG_SLEEP_MS;
      hiddenAt = 0;
      if (down || slept) setAttempt((a) => a + 1);
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);

    return () => {
      if (retryTimer) clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      liveRef.current = false;
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [code, selfId, attempt]);

  // Re-track when name/team changes, without reconnecting.
  useEffect(() => {
    const channel = channelRef.current;
    if (channel && liveRef.current && selfRef.current) void channel.track(selfRef.current);
  }, [selfKey]);

  const send = useCallback(<T extends RoomEventType>(type: T, payload: RoomEventPayload<T>) => {
    const channel = channelRef.current;
    const me = selfRef.current;
    if (!me) return;
    const event = { ...payload, type, from: me.id, ts: Date.now() } as RoomEventOf<T>;
    if (channel) void channel.send({ type: "broadcast", event: BROADCAST_EVENT, payload: event });
    // Broadcasts don't come back to the sender, so hand them to this device's
    // own listeners too. That's how a hosting phone hears its own throws and
    // shakes, and how a phone sees its own photo land on its wall view.
    queueMicrotask(() => handlersRef.current.get(type)?.forEach((h) => (h as (e: RoomEventOf<T>) => void)(event)));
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

  /** Take this device off the "who's here" list right away (before navigating off). */
  const leave = useCallback(async () => {
    const channel = channelRef.current;
    if (!channel) return;
    try {
      await Promise.race([channel.untrack(), new Promise((r) => setTimeout(r, 1500))]);
    } catch {
      // Unmounting removes the channel anyway; presence catches up.
    }
  }, []);

  const players = members.filter((m) => m.device === "phone");
  const screenOnline = members.some((m) => m.device === "screen");

  return { status, members, players, screenOnline, send, on, leave };
}
