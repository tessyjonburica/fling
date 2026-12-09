import { describe, expect, it } from "vitest";
import { parseRoomEvent, presenceSchema } from "./events";

const base = { from: "p1", ts: 1 };

describe("parseRoomEvent", () => {
  it("accepts a valid mode:set", () => {
    expect(parseRoomEvent({ type: "mode:set", mode: "wall", ...base })).toEqual({
      type: "mode:set",
      mode: "wall",
      ...base,
    });
  });

  it("rejects unknown types and modes", () => {
    expect(parseRoomEvent({ type: "nope", ...base })).toBeNull();
    expect(parseRoomEvent({ type: "mode:set", mode: "disco", ...base })).toBeNull();
  });

  it("rejects events without sender or timestamp", () => {
    expect(parseRoomEvent({ type: "state:request" })).toBeNull();
    expect(parseRoomEvent({ type: "state:request", from: "", ts: 1 })).toBeNull();
  });

  it("accepts room:end and a host handoff with a real-looking secret", () => {
    expect(parseRoomEvent({ type: "room:end", ...base })).not.toBeNull();
    const secret = "a".repeat(32);
    expect(parseRoomEvent({ type: "host:handoff", to: "p2", secret, ...base })).not.toBeNull();
    expect(parseRoomEvent({ type: "host:handoff", to: "p2", secret: "short", ...base })).toBeNull();
    expect(parseRoomEvent({ type: "host:handoff", secret, ...base })).toBeNull();
  });

  it("caps batched shake counts", () => {
    expect(parseRoomEvent({ type: "shake:tick", team: "a", count: 3, ...base })).not.toBeNull();
    expect(parseRoomEvent({ type: "shake:tick", team: "a", count: 50, ...base })).toBeNull();
    expect(parseRoomEvent({ type: "shake:tick", team: "c", count: 1, ...base })).toBeNull();
  });

  it("validates photo URLs", () => {
    const photo = { type: "photo:new", id: "x", name: "Ada", vx: 0, vy: -900, ...base };
    expect(parseRoomEvent({ ...photo, url: "https://example.com/a.jpg" })).not.toBeNull();
    expect(parseRoomEvent({ ...photo, url: "not a url" })).toBeNull();
  });

  it("handles garbage input", () => {
    expect(parseRoomEvent(null)).toBeNull();
    expect(parseRoomEvent("mode:set")).toBeNull();
  });
});

describe("presenceSchema", () => {
  it("trims names and rejects empty ones", () => {
    const meta = { id: "p1", team: null, device: "phone", joinedAt: 1 };
    expect(presenceSchema.parse({ ...meta, name: "  Ada " }).name).toBe("Ada");
    expect(presenceSchema.safeParse({ ...meta, name: "   " }).success).toBe(false);
  });
});
