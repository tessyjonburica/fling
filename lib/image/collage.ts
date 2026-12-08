"use client";

import { zipSync } from "fflate";
import { APP_NAME, APP_SLUG } from "@/lib/config";
import { bestLayout, FRAME_PAD, gentleTilt } from "@/lib/game/collage-layout";
import type { WallPhoto } from "@/lib/wall-photos";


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

const CORK = "#B98B5B";
const INK = "rgba(43,33,27,.55)";

/** Rough guess: screenshots and text posts are mostly flat white/black areas. */
function looksTexty(bmp: ImageBitmap): boolean {
  if (bmp.height / bmp.width > 1.6) return true; // phone screenshot shape
  const c = document.createElement("canvas");
  c.width = 48;
  c.height = 48;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return false;
  x.drawImage(bmp, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data;
  let flat = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (Math.max(r, g, b) - Math.min(r, g, b) < 20 && (lum > 228 || lum < 28)) flat++;
  }
  return flat / (48 * 48) > 0.42;
}

/** Seeded random so the texture is the same every download. */
function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function drawCorkBoard(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number) {
  // wooden frame
  const wood = ctx.createLinearGradient(0, 0, w, h);
  wood.addColorStop(0, "#7A5234");
  wood.addColorStop(0.5, "#6A4329");
  wood.addColorStop(1, "#5A3822");
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, w, h);
  const rand = seeded(7);
  ctx.strokeStyle = "rgba(30,18,10,.18)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + rand() * 12 - 6, w * 0.7, y + rand() * 12 - 6, w, y + rand() * 8 - 4);
    ctx.stroke();
  }

  // cork
  const ix = frame, iy = frame, iw = w - frame * 2, ih = h - frame * 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();
  ctx.fillStyle = CORK;
  ctx.fillRect(ix, iy, iw, ih);
  for (let i = 0; i < 26; i++) {
    const bx = ix + rand() * iw, by = iy + rand() * ih;
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, 200 + rand() * 300);
    g.addColorStop(0, rand() > 0.5 ? "rgba(255,230,190,.10)" : "rgba(60,35,15,.10)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(ix, iy, iw, ih);
  }
  const grains = Math.round((iw * ih) / 260);
  for (let i = 0; i < grains; i++) {
    const r = 0.8 + rand() * 1.8;
    ctx.fillStyle = rand() > 0.55 ? `rgba(60,36,16,${0.18 + rand() * 0.25})` : `rgba(255,236,200,${0.12 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.arc(ix + rand() * iw, iy + rand() * ih, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // warm lamp light in the middle, darker edges
  const vig = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.72);
  vig.addColorStop(0, "rgba(255,214,150,.16)");
  vig.addColorStop(0.6, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(30,16,6,.45)");
  ctx.fillStyle = vig;
  ctx.fillRect(ix, iy, iw, ih);
  // inner shadow under the frame
  ctx.strokeStyle = "rgba(30,16,6,.45)";
  ctx.lineWidth = 18;
  ctx.filter = "blur(10px)";
  ctx.strokeRect(ix, iy, iw, ih);
  ctx.filter = "none";
  ctx.restore();
}

function pencil(ctx: CanvasRenderingContext2D, d: string, x: number, y: number, s: number, color = INK, width = 3) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(d));
  ctx.restore();
}

/** A few of the app's doodles, drawn in pencil on the cork. */
function drawDoodles(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number, header: number) {
  const s = w / 2560;
  // paper plane with a dashed trail, top right
  ctx.save();
  ctx.setLineDash([10 * s, 16 * s]);
  pencil(ctx, "M 10 90 C 50 100, 80 40, 120 60 C 150 74, 160 50, 176 40", w - 760 * s, frame + 20 * s, 2.2 * s, INK, 2.5);
  ctx.restore();
  pencil(ctx, "M 170 40 L 214 18 L 196 56 L 188 44 Z M 188 44 L 214 18", w - 760 * s, frame + 20 * s, 2.2 * s, INK, 2.5);
  // star, swirl, heart, squiggle
  pencil(ctx, "M 30 30 l 4 10 l 11 1 l -8 7 l 3 11 l -10 -6 l -10 6 l 3 -11 l -8 -7 l 11 -1 Z", w - 300 * s, frame + 26 * s, 2 * s);
  pencil(ctx, "M 20 96 q 12 -12 24 0 t 24 0 t 24 0", w - 330 * s, frame + header * 0.2, 2 * s);
  pencil(ctx, "M 120 80 c 6 -10, 20 -4, 14 6 l -10 12 l -10 -12 c -6 -10, 8 -16, 14 -6", w - 420 * s, frame + header * 0.05, 2 * s, "rgba(194,87,58,.7)");
  // sleepy cat, bottom left corner of the cork
  const cy = h - frame - 120 * s;
  pencil(ctx, "M 24 92 C 18 62, 44 40, 80 42 C 116 44, 138 62, 134 92 Z M 34 64 L 30 40 L 46 52 C 54 48, 62 48, 70 52 L 84 40 L 82 64 M 45 66 q 4 4 8 0 M 61 66 q 4 4 8 0 M 132 86 C 150 84, 154 66, 144 58", frame + 30 * s, cy - 60 * s, 1.4 * s);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Save the wall as a keepsake PNG: a cork board with every photo big and readable. */
export async function downloadCollage(code: string, photos: WallPhoto[]) {
  await document.fonts?.ready;
  const loaded = (await Promise.all(photos.map(async (p) => ({ p, bmp: await loadBitmap(p.url) })))).filter(
    (x): x is { p: WallPhoto; bmp: ImageBitmap } => x.bmp !== null,
  );

  const W = 2560;
  const FRAME = 48;
  const HEADER = 190;
  const MARGIN = 64;
  // Grow the page for big parties so photos never get tiny.
  let H = 1440;
  const items = loaded.map(({ bmp }) => ({ aspect: bmp.width / bmp.height }));
  let layout = bestLayout(items, W - (FRAME + MARGIN) * 2, H - FRAME * 2 - HEADER - MARGIN);
  while (layout.boxes.length && Math.min(...layout.boxes.map((b) => b.imgW)) < 360 && H < 2880) {
    H += 360;
    layout = bestLayout(
      items,
      W - (FRAME + MARGIN) * 2,
      H - FRAME * 2 - HEADER - MARGIN,
    );
  }

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const hand = cssVar("--font-caveat") || "cursive";
  const display = cssVar("--font-fraunces") || "serif";
  const sans = cssVar("--font-inter-tight") || "sans-serif";

  drawCorkBoard(ctx, W, H, FRAME);
  drawDoodles(ctx, W, H, FRAME, HEADER);

  // title label
  const date = new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  ctx.save();
  ctx.translate(FRAME + MARGIN, FRAME + 40);
  ctx.rotate(-0.018);
  ctx.shadowColor = "rgba(43,28,18,.45)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.font = `600 64px ${display}`;
  const title = "Photo Wall";
  const sub = `${APP_NAME} · Room ${code} · ${date} · ${loaded.length} ${loaded.length === 1 ? "photo" : "photos"}`;
  const subFont = `500 28px ${sans}`;
  const tw = ctx.measureText(title).width;
  ctx.font = subFont;
  const sw = ctx.measureText(sub).width;
  const boxW = Math.max(tw, sw) + 72;
  ctx.fillStyle = "#FBF7EF";
  ctx.fillRect(0, 0, boxW, 126);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "rgba(232,161,58,.6)";
  ctx.fillRect(boxW / 2 - 70, -16, 140, 32);
  ctx.fillStyle = "#2B211B";
  ctx.font = `600 64px ${display}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(title, 36, 70);
  ctx.fillStyle = "#6B5A4C";
  ctx.font = subFont;
  ctx.fillText(sub, 36, 108);
  ctx.restore();

  const ox = FRAME + MARGIN;
  const oy = FRAME + HEADER;
  for (const box of layout.boxes) {
    const { p, bmp } = loaded[box.index];
    const texty = looksTexty(bmp);
    const tilt = (gentleTilt(p.id, texty) * Math.PI) / 180;
    const pad = box.imgW * FRAME_PAD;
    ctx.save();
    ctx.translate(ox + box.x + box.w / 2, oy + box.y + box.h / 2);
    ctx.rotate(tilt);
    ctx.shadowColor = "rgba(30,16,6,.5)";
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#FBF7EF";
    ctx.fillRect(-box.w / 2, -box.h / 2, box.w, box.h);
    ctx.shadowColor = "transparent";

    // image, cropped only if it was extremely tall or wide
    const target = box.imgW / box.imgH;
    let sw2 = bmp.width, sh2 = bmp.height;
    if (bmp.width / bmp.height > target) sw2 = bmp.height * target;
    else sh2 = bmp.width / target;
    ctx.drawImage(bmp, (bmp.width - sw2) / 2, (bmp.height - sh2) / 2, sw2, sh2, -box.w / 2 + pad, -box.h / 2 + pad, box.imgW, box.imgH);
    ctx.strokeStyle = "rgba(43,33,27,.12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-box.w / 2 + pad, -box.h / 2 + pad, box.imgW, box.imgH);

    // caption
    const band = box.h - pad - box.imgH;
    const capY = box.h / 2 - band / 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#2B211B";
    const main = p.caption || p.name;
    const size = Math.max(32, Math.min(58, band * 0.5));
    ctx.font = `${Math.round(size)}px ${hand}`;
    ctx.fillText(main, 0, p.caption ? capY - band * 0.12 : capY, box.w - pad * 2);
    if (p.caption) {
      ctx.fillStyle = "#6B5A4C";
      ctx.font = `600 ${Math.round(size * 0.38)}px ${sans}`;
      ctx.fillText(p.name.toUpperCase(), 0, capY + band * 0.28, box.w - pad * 2);
    }

    // tape for photos, a push pin for screenshots
    if (texty) {
      ctx.fillStyle = "rgba(0,0,0,.25)";
      ctx.beginPath();
      ctx.arc(4, -box.h / 2 + pad * 0.5 + 6, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#C2573A";
      ctx.beginPath();
      ctx.arc(0, -box.h / 2 + pad * 0.5, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.45)";
      ctx.beginPath();
      ctx.arc(-5, -box.h / 2 + pad * 0.5 - 5, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(-0.04);
      ctx.fillStyle = "rgba(232,161,58,.55)";
      roundRect(ctx, -box.w * 0.17, -box.h / 2 - 18, box.w * 0.34, 40, 3);
      ctx.fill();
    }
    ctx.restore();
    bmp.close();
  }

  if (loaded.length === 0) {
    ctx.fillStyle = "#2B211B";
    ctx.font = `600 72px ${display}`;
    ctx.textAlign = "center";
    ctx.fillText("No photos yet.", W / 2, H / 2);
  }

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
