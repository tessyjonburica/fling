/**
 * Collage layout: justified rows (like a photo album page), so every photo
 * keeps its real shape, nothing overlaps and photos are as big as the page
 * allows. Pure, so it's easy to test.
 *
 * Each frame is a polaroid around the image: side/top border = PAD × image
 * width, bottom (caption) = BOTTOM × image width, so captions are the same
 * size on wide and tall photos.
 */
export const FRAME_PAD = 0.045;
export const FRAME_BOTTOM = 0.17;

export type CollageItem = { aspect: number };
export type CollageBox = { index: number; x: number; y: number; w: number; h: number; imgW: number; imgH: number };

/** Frame width / frame height for an image of this aspect (w/h). */
export function frameAspect(aspect: number) {
  return ((1 + 2 * FRAME_PAD) * aspect) / (1 + aspect * (FRAME_PAD + FRAME_BOTTOM));
}

/** Image size inside a frame of width w. */
export function imageInFrame(w: number, aspect: number) {
  const imgW = w / (1 + 2 * FRAME_PAD);
  return { imgW, imgH: imgW / aspect };
}

type Row = { items: number[]; aspectSum: number };

function packRows(aspects: number[], width: number, rowH: number, gap: number): Row[] {
  const rows: Row[] = [];
  let cur: Row = { items: [], aspectSum: 0 };
  aspects.forEach((a, i) => {
    const fa = frameAspect(a);
    const nextW = (cur.aspectSum + fa) * rowH + cur.items.length * gap;
    if (cur.items.length > 0 && nextW > width) {
      rows.push(cur);
      cur = { items: [], aspectSum: 0 };
    }
    cur.items.push(i);
    cur.aspectSum += fa;
  });
  if (cur.items.length) rows.push(cur);
  return rows;
}

/**
 * Lay `items` into a `width` × `height` area. Finds the biggest row height
 * that still fits, stretches full rows to the edges (within MAX_STRETCH) and
 * centres the last row. Returns boxes in area coordinates.
 */
export function layoutCollage(
  items: CollageItem[],
  width: number,
  height: number,
  gap = Math.round(width * 0.018),
): { boxes: CollageBox[]; usedHeight: number } {
  if (items.length === 0) return { boxes: [], usedHeight: 0 };
  // Very tall or very wide images would dominate a row; keep them sane.
  const aspects = items.map((it) => Math.min(2.2, Math.max(0.42, it.aspect || 1)));
  const MAX_STRETCH = 1.35;

  const build = (rowH: number) => {
    const rows = packRows(aspects, width, rowH, gap);
    const boxes: CollageBox[] = [];
    let y = 0;
    rows.forEach((row, r) => {
      const gaps = (row.items.length - 1) * gap;
      const isLast = r === rows.length - 1;
      let h = (width - gaps) / row.aspectSum;
      if (h > rowH * MAX_STRETCH || (isLast && h > rowH)) h = isLast ? Math.min(h, rowH) : rowH * MAX_STRETCH;
      const rowW = row.aspectSum * h + gaps;
      let x = (width - rowW) / 2;
      for (const i of row.items) {
        const w = frameAspect(aspects[i]) * h;
        boxes.push({ index: i, x, y, w, h, ...imageInFrame(w, aspects[i]) });
        x += w + gap;
      }
      y += h + gap;
    });
    return { boxes, usedHeight: y - gap };
  };

  // Binary search the largest row height that fits.
  let lo = 40;
  let hi = height;
  let best = build(lo);
  for (let k = 0; k < 28; k++) {
    const mid = (lo + hi) / 2;
    const out = build(mid);
    if (out.usedHeight <= height) {
      best = out;
      lo = mid;
    } else hi = mid;
  }
  // Centre the block vertically.
  const dy = Math.max(0, (height - best.usedHeight) / 2);
  return { boxes: best.boxes.map((b) => ({ ...b, y: b.y + dy })), usedHeight: best.usedHeight };
}

/** Small, stable tilt from an id (degrees). Text-heavy images stay flat. */
export function gentleTilt(id: string, texty: boolean) {
  if (texty) return 0;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (((h >>> 0) % 300) / 100 - 1.5);
}

/**
 * Masonry columns: every photo gets the same width, so tall screenshots come
 * out as wide as everything else (rows would make them thin). Uses the most
 * columns' width that still fits the height.
 */
export function layoutMasonry(
  items: CollageItem[],
  width: number,
  height: number,
  gap = Math.round(width * 0.018),
): { boxes: CollageBox[]; usedHeight: number } {
  if (items.length === 0) return { boxes: [], usedHeight: 0 };
  const aspects = items.map((it) => Math.min(2.2, Math.max(0.42, it.aspect || 1)));
  const build = (cols: number) => {
    const colW = (width - (cols - 1) * gap) / cols;
    const heights = new Array(cols).fill(0);
    const boxes = aspects.map((a, i) => {
      const c = heights.indexOf(Math.min(...heights));
      const h = colW / frameAspect(a);
      const box = { index: i, col: c, x: c * (colW + gap), y: heights[c], w: colW, h, ...imageInFrame(colW, a) };
      heights[c] += h + gap;
      return box;
    });
    // Centre each column on its own so short columns don't leave a gap at the bottom.
    const used = Math.max(...heights) - gap;
    const centred: CollageBox[] = boxes.map(({ col, ...b }) => ({ ...b, y: b.y + (used - (heights[col] - gap)) / 2 }));
    return { boxes: centred, usedHeight: used };
  };
  let out = build(items.length);
  for (let cols = 1; cols <= items.length; cols++) {
    const o = build(cols);
    if (o.usedHeight <= height) {
      out = o;
      break;
    }
  }
  // Even one photo per column is too tall: shrink everything to fit.
  if (out.usedHeight > height) {
    const k = height / out.usedHeight;
    out = {
      usedHeight: height,
      boxes: out.boxes.map((b) => ({ ...b, x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k, imgW: b.imgW * k, imgH: b.imgH * k })),
    };
  }
  // Centre: horizontally if there are spare columns' worth, and vertically.
  const right = Math.max(...out.boxes.map((b) => b.x + b.w));
  const dx = (width - right) / 2;
  const dy = Math.max(0, (height - out.usedHeight) / 2);
  return { boxes: out.boxes.map((b) => ({ ...b, x: b.x + dx, y: b.y + dy })), usedHeight: out.usedHeight };
}

/** Pick whichever layout makes the smallest photo widest (that's what makes text readable). */
export function bestLayout(items: CollageItem[], width: number, height: number) {
  const rows = layoutCollage(items, width, height);
  const cols = layoutMasonry(items, width, height);
  const minW = (l: { boxes: CollageBox[] }) => Math.min(...l.boxes.map((b) => b.imgW));
  return items.length && minW(cols) > minW(rows) * 1.1 ? cols : rows;
}
