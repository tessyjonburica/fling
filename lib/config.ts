/**
 * The app's display name. It's a placeholder until a final name is picked,
 * so every visible mention of it reads from here.
 */
export const APP_NAME = "Fling";

/** Lowercase, URL/storage-safe version of the name (localStorage keys etc). */
export const APP_SLUG = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Letters only, minus the ambiguous O and I (digits are excluded entirely). */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const ROOM_CODE_LENGTH = 4;

export const MODES = ["lobby", "wall", "shake", "potato"] as const;
export type Mode = (typeof MODES)[number];

export const MODE_LABELS: Record<Mode, string> = {
  lobby: "Lobby",
  wall: "Photo Wall",
  shake: "Shake Battle",
  potato: "Hot Potato",
};

export const MAX_NAME_LENGTH = 20;

export const TEAM_LABELS = { a: "Terracotta", b: "Sage" } as const;
export const TEAM_COLORS = { a: "var(--terracotta)", b: "var(--sage)" } as const;

/** Supabase Storage bucket for Photo Wall uploads. */
export const WALL_BUCKET = "wall";

/** One-line pitch used in page metadata, link previews and the manifest. */
export const APP_DESCRIPTION =
  "Phones in hand, one big screen. Photo Wall, Shake Battle and Hot Potato: party games for the living room, no app to install.";

/** Canonical origin for absolute URLs in link previews. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://fling-vert.vercel.app");

/** The maker's links, shown as two quiet icons at the foot of the landing page. */
export const MAKER_LINKS = {
  x: "https://x.com/tessy_dev",
  github: "https://github.com/tessyjonburica",
} as const;
