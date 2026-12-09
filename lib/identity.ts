"use client";

import { APP_SLUG } from "@/lib/config";

const KEY_ID = `${APP_SLUG}:player-id`;
const KEY_NAME = `${APP_SLUG}:player-name`;
const hostKey = (code: string) => `${APP_SLUG}:host:${code}`;
const remoteKey = (code: string) => `${APP_SLUG}:remote:${code}`;

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // nothing to forget
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode etc. Fine, we just won't remember.
  }
}

/** Stable per-device id so a reload rejoins as the same player. */
export function getPlayerId(): string {
  let id = safeGet(KEY_ID);
  if (!id) {
    id = crypto.randomUUID();
    safeSet(KEY_ID, id);
  }
  return id;
}

export const getSavedName = () => safeGet(KEY_NAME) ?? "";
export const saveName = (name: string) => safeSet(KEY_NAME, name);

export const getHostSecret = (code: string) => safeGet(hostKey(code));
export const saveHostSecret = (code: string, secret: string) => safeSet(hostKey(code), secret);

/** Phones-only rooms (no big screen). Remembered per device so a reload knows. */
export const isRemoteRoom = (code: string) => safeGet(remoteKey(code)) === "1";
export const markRemoteRoom = (code: string) => safeSet(remoteKey(code), "1");

/** After leaving or ending a room: this device no longer hosts it. */
export function forgetRoom(code: string) {
  safeRemove(hostKey(code));
  safeRemove(remoteKey(code));
}
