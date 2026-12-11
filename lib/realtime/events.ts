import { z } from "zod";
import { MAX_NAME_LENGTH, MODES } from "@/lib/config";
import { MAX_SCORE_ROWS, scoreRowSchema } from "@/lib/scores";

/**
 * Every realtime message on `room:{code}` is one broadcast event named
 * BROADCAST_EVENT whose payload is a RoomEvent. Incoming payloads are always
 * validated with `parseRoomEvent`; anything malformed is dropped.
 */
export const BROADCAST_EVENT = "evt";

export const modeSchema = z.enum(MODES);
export const teamSchema = z.enum(["a", "b"]);
export type Team = z.infer<typeof teamSchema>;

const id = z.string().min(1).max(64);
const name = z.string().trim().min(1).max(MAX_NAME_LENGTH);
const base = { from: id, ts: z.number().finite() };

export const roomEventSchema = z.discriminatedUnion("type", [
  // screen (or the hosting phone in a phones-only room) → all: current mode,
  // also re-sent to late joiners. `remote` marks a room with no big screen.
  z.object({ type: z.literal("mode:set"), ...base, mode: modeSchema, remote: z.boolean().optional() }),

  // host → all: the room is over. Receivers double-check with get_room, so a
  // stray message can't kick anyone out of a room that's still open.
  z.object({ type: z.literal("room:end"), ...base }),

  // leaving host phone → all: `to` runs the room from now on. Phones-only
  // rooms only; the secret lets the new host switch games and end the room.
  z.object({ type: z.literal("host:handoff"), ...base, to: id, secret: z.string().min(16).max(128) }),

  // phone → screen: "I just (re)connected, tell me what's going on"
  z.object({ type: z.literal("state:request"), ...base }),

  // phone → all: a photo was thrown at the wall
  z.object({
    type: z.literal("photo:new"),
    ...base,
    id,
    url: z.url(),
    name,
    caption: z.string().max(140).nullish(),
    vx: z.number().finite(),
    vy: z.number().finite(),
  }),

  // phone → screen: batched shakes (every ~150ms, never per shake)
  z.object({
    type: z.literal("shake:tick"),
    ...base,
    team: teamSchema,
    count: z.number().int().min(0).max(5),
  }),

  // screen → all: authoritative Shake Battle state
  z.object({
    type: z.literal("shake:state"),
    ...base,
    phase: z.enum(["ready", "countdown", "live", "done"]),
    ropePos: z.number().min(-1).max(1),
    scores: z.object({ a: z.number().min(0), b: z.number().min(0) }),
    countdownEndsAt: z.number().optional(),
    endsAt: z.number().optional(),
    intensity: z.number().min(0).max(1).optional(),
    winner: teamSchema.nullish(),
  }),

  // host → all: the room scoreboard, sent after each scored round and to
  // devices that (re)connect.
  z.object({ type: z.literal("scores:state"), ...base, rows: z.array(scoreRowSchema).max(MAX_SCORE_ROWS) }),

  // phone (holder only) → screen: throw intent
  z.object({
    type: z.literal("potato:throw"),
    ...base,
    to: id.optional(),
    angle: z.number().finite(),
    speed: z.number().finite().min(0),
  }),

  // screen → all: authoritative Hot Potato state. The real fuse time never
  // leaves the screen; phones only get a vague 0–1 intensity.
  z.object({
    type: z.literal("potato:state"),
    ...base,
    phase: z.enum(["waiting", "live", "exploded", "done"]),
    holder: id.nullable(),
    seats: z.array(id).optional(),
    alive: z.array(id),
    out: z.array(id),
    intensity: z.number().min(0).max(1).optional(),
    winner: id.nullish(),
  }),
]);

export type RoomEvent = z.infer<typeof roomEventSchema>;
export type RoomEventType = RoomEvent["type"];
export type RoomEventOf<T extends RoomEventType> = Extract<RoomEvent, { type: T }>;
/** What a sender provides; `type`, `from` and `ts` are filled in by `send`. */
export type RoomEventPayload<T extends RoomEventType> = Omit<
  RoomEventOf<T>,
  "type" | "from" | "ts"
>;

export function parseRoomEvent(raw: unknown): RoomEvent | null {
  const result = roomEventSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Presence metadata each device tracks on the room channel. */
export const presenceSchema = z.object({
  id,
  name,
  team: teamSchema.nullable(),
  device: z.enum(["phone", "screen"]),
  joinedAt: z.number(),
  /** This phone runs the room (phones-only rooms have no big screen). */
  hosting: z.boolean().optional(),
});
export type PresenceMeta = z.infer<typeof presenceSchema>;
