"use client";

import { getBrowserSupabase } from "@/lib/supabase/client";

export { WALL_BUCKET } from "@/lib/config";
import { WALL_BUCKET } from "@/lib/config";

export type WallPhoto = {
  id: string;
  url: string;
  name: string;
  caption?: string | null;
  vx: number;
  vy: number;
  /** false for photos loaded on page load (no landing animation) */
  fresh: boolean;
};

export function wallUrlPrefix(): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${WALL_BUCKET}/`;
}

/** Only accept photo URLs that point at our own bucket. */
export function isWallUrl(url: string): boolean {
  return url.startsWith(wallUrlPrefix());
}

export async function uploadWallPhoto(opts: {
  roomId: string;
  photoId: string;
  blob: Blob;
  name: string;
  caption: string | null;
}): Promise<string> {
  const supabase = getBrowserSupabase();
  const path = `${opts.roomId}/${opts.photoId}.jpg`;
  const { error } = await supabase.storage
    .from(WALL_BUCKET)
    .upload(path, opts.blob, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
  if (error) throw error;
  const { error: rowError } = await supabase.from("wall_photos").insert({
    id: opts.photoId,
    room_id: opts.roomId,
    player_name: opts.name,
    storage_path: path,
    caption: opts.caption,
  });
  if (rowError) throw rowError;
  return supabase.storage.from(WALL_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function listWallPhotos(code: string): Promise<WallPhoto[]> {
  const supabase = getBrowserSupabase();
  const { data, error } = await supabase.rpc("list_wall_photos", { p_code: code });
  if (error) throw error;
  return ((data ?? []) as { id: string; storage_path: string; player_name: string; caption: string | null }[]).map(
    (row) => ({
      id: row.id,
      url: supabase.storage.from(WALL_BUCKET).getPublicUrl(row.storage_path).data.publicUrl,
      name: row.player_name,
      caption: row.caption,
      vx: 0,
      vy: 0,
      fresh: false,
    }),
  );
}
