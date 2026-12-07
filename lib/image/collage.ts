"use client";

import { zipSync } from "fflate";
import { APP_SLUG } from "@/lib/config";
import type { Placement } from "@/lib/game/wall";
import type { WallPhoto } from "@/lib/wall-photos";

const W = 2560;
const H = 1440;

async function loadBitmap(url: string): Promise<ImageBitmap | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    return await createImageBitmap(await res.blob());
  } catch {
    return null;
  }
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const stamp = (code: string) => `${APP_SLUG}-${code}-${new Date().toISOString().slice(0, 10)}`;

/** Draw the wall as it looks on screen (minus the corner pile) and save a PNG. */
export async function downloadCollage(code: string, photos: WallPhoto[], placements: Placement[]) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#1E1712";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.55);
  glow.addColorStop(0, "rgba(232,161,58,0.18)");
  glow.addColorStop(0.5, "rgba(232,161,58,0.05)");
  glow.addColorStop(1, "rgba(232,161,58,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const byId = new Map(photos.map((p) => [p.id, p]));
  const onTable = placements.filter((p) => !p.stacked);
  const bitmaps = await Promise.all(onTable.map((p) => loadBitmap(byId.get(p.id)?.url ?? "")));
  const hand = cssVar("--font-caveat") || "cursive";

  const frameW = W * 0.13;
  const pad = frameW * 0.05;
  const imgSize = frameW - pad * 2;
  const frameH = pad + imgSize + frameW * 0.2;

  onTable.forEach((pl, i) => {
    const bmp = bitmaps[i];
    const photo = byId.get(pl.id);
    if (!bmp || !photo) return;
    ctx.save();
    ctx.translate(pl.x * W, pl.y * H);
    ctx.rotate((pl.rotate * Math.PI) / 180);

    ctx.shadowColor = "rgba(43,28,18,0.55)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#FBF7EF";
    ctx.fillRect(-frameW / 2, -frameH / 2, frameW, frameH);
    ctx.shadowColor = "transparent";

    // cover-crop to a square
    const side = Math.min(bmp.width, bmp.height);
    ctx.drawImage(
      bmp,
      (bmp.width - side) / 2,
      (bmp.height - side) / 2,
      side,
      side,
      -frameW / 2 + pad,
      -frameH / 2 + pad,
      imgSize,
      imgSize,
    );

    const label = photo.caption || photo.name;
    ctx.fillStyle = "#6B5A4C";
    ctx.font = `${Math.round(frameW * 0.11)}px ${hand}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, frameH / 2 - frameW * 0.1, frameW - pad * 2);

    if (pl.tape) {
      ctx.rotate(-0.05);
      ctx.fillStyle = "rgba(232,161,58,0.5)";
      ctx.fillRect(-frameW * 0.21, -frameH / 2 - frameW * 0.05, frameW * 0.42, frameW * 0.11);
    }
    ctx.restore();
    bmp.close();
  });

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (blob) download(blob, `${stamp(code)}-collage.png`);
}

/** Zip every original photo (as uploaded) and save it. */
export async function downloadAllPhotos(code: string, photos: WallPhoto[]) {
  const files: Record<string, Uint8Array> = {};
  const used = new Map<string, number>();
  await Promise.all(
    photos.map(async (p) => {
      try {
        const res = await fetch(p.url, { mode: "cors" });
        if (!res.ok) return;
        const base = p.name.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-|-$/g, "") || "photo";
        const n = (used.get(base) ?? 0) + 1;
        used.set(base, n);
        files[`${base}-${n}.jpg`] = new Uint8Array(await res.arrayBuffer());
      } catch {
        // skip ones that fail
      }
    }),
  );
  // JPEGs don't compress further; store only.
  const zipped = zipSync(files, { level: 0 });
  download(new Blob([zipped as BlobPart], { type: "application/zip" }), `${stamp(code)}-photos.zip`);
}
