/**
 * Seven-segment meter display decoder.
 *
 * Auto-rickshaw meters show the fare on seven-segment digits. Instead of treating the display as free text,
 * this decoder locates each digit and checks which of its seven bars are lit. It is deterministic, runs in the
 * browser in milliseconds and needs no network. If it cannot read the display confidently it returns null so the
 * caller can fall back to cloud OCR (OCR.space) and then Tesseract.js.
 *
 * Input: grayscale pixels of the cropped meter display (the same ROI the OCR pipeline uses).
 */

export interface SevenSegmentResult {
  /** Recognised characters, e.g. "138.00" (digits and at most one decimal point). */
  text: string;
  /** 0..1 heuristic confidence (1 = every digit matched a valid pattern with clear margins). */
  confidence: number;
  digits: number;
}

// Segment order: a(top) b(top-right) c(bottom-right) d(bottom) e(bottom-left) f(top-left) g(middle)
const PATTERNS: Record<string, string> = {
  abcdef: '0',
  bc: '1',
  abdeg: '2',
  abcdg: '3',
  bcfg: '4',
  acdfg: '5',
  acdefg: '6',
  abc: '7',
  abcdefg: '8',
  abcdfg: '9',
  // common alternates (6 and 9 drawn with / without tail, 7 with top-left bar)
  cdefg: '6',
  abcfg: '9',
  abcf: '7',
};

const ZONES: Record<string, [number, number, number, number]> = {
  // [x0, x1, y0, y1] as fractions of the digit bounding box
  a: [0.2, 0.8, 0.0, 0.17],
  d: [0.2, 0.8, 0.83, 1.0],
  g: [0.2, 0.8, 0.41, 0.59],
  f: [0.0, 0.3, 0.12, 0.47],
  b: [0.7, 1.0, 0.12, 0.47],
  e: [0.0, 0.3, 0.53, 0.88],
  c: [0.7, 1.0, 0.53, 0.88],
};

const LIT_RATIO = 0.6;
const MIN_CONFIDENCE = 0.72; // below this the reading is rejected

// ── helpers ─────────────────────────────────────────────────

const otsu = (values: Uint8Array | Float32Array, bins = 256): number => {
  const hist = new Array<number>(bins).fill(0);
  let max = 0;
  for (let i = 0; i < values.length; i++) if (values[i] > max) max = values[i];
  const scale = max > 0 ? (bins - 1) / max : 1;
  for (let i = 0; i < values.length; i++) hist[Math.min(bins - 1, Math.round(values[i] * scale))]++;
  const total = values.length;
  let sum = 0;
  for (let i = 0; i < bins; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, bestT = 0;
  for (let t = 0; t < bins; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; bestT = t; }
  }
  return bestT / scale;
};

/** Box blur using an integral image. radius in pixels. */
const boxBlur = (src: Float32Array, w: number, h: number, r: number): Float32Array => {
  const W = w + 1;
  const integral = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    for (let x = 0; x < w; x++) {
      rowSum += src[y * w + x];
      integral[(y + 1) * W + (x + 1)] = integral[y * W + (x + 1)] + rowSum;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const s = integral[y1 * W + x1] - integral[y0 * W + x1] - integral[y1 * W + x0] + integral[y0 * W + x0];
      out[y * w + x] = s / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
};

/** Binary mask of "lit segment" pixels: bright-on-dark or dark-on-light, with broad glare removed. */
const segmentMask = (gray: Uint8Array | Uint8ClampedArray, w: number, h: number): Uint8Array => {
  const g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = gray[i];

  // Polarity: lit segments are the minority class
  const t0 = otsu(Uint8Array.from(gray));
  let bright = 0;
  for (let i = 0; i < g.length; i++) if (g[i] > t0) bright++;
  if (bright > g.length / 2) for (let i = 0; i < g.length; i++) g[i] = 255 - g[i]; // dark digits -> bright

  // Remove slowly varying background / glare (white top-hat): keep thin bright structures
  const radius = Math.max(4, Math.round(h * 0.14));
  const bg = boxBlur(g, w, h, radius);
  const top = new Float32Array(w * h);
  for (let i = 0; i < top.length; i++) top[i] = Math.max(0, g[i] - bg[i]);

  const t = otsu(top);
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = top[i] > t && top[i] > 8 ? 1 : 0;
  return mask;
};

const dilate = (mask: Uint8Array, w: number, h: number, r: number): Uint8Array => {
  const f = new Float32Array(mask.length);
  for (let i = 0; i < f.length; i++) f[i] = mask[i];
  const b = boxBlur(f, w, h, r);
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < out.length; i++) out[i] = b[i] > 0 ? 1 : 0;
  return out;
};

/** Horizontal shear of a mask about its vertical centre (to straighten italic or tilted digits). */
const shear = (mask: Uint8Array, w: number, h: number, k: number): Uint8Array => {
  if (k === 0) return mask;
  const out = new Uint8Array(mask.length);
  const cy = h / 2;
  for (let y = 0; y < h; y++) {
    const dx = Math.round(k * (y - cy));
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      const nx = x + dx;
      if (nx >= 0 && nx < w) out[y * w + nx] = 1;
    }
  }
  return out;
};

/** Rotate a mask by `deg` degrees about its centre (nearest neighbour). */
const rotate = (mask: Uint8Array, w: number, h: number, deg: number): Uint8Array => {
  if (deg === 0) return mask;
  const rad = (deg * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  const cx = w / 2, cy = h / 2;
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // inverse mapping
      const sx = Math.round(cos * (x - cx) + sin * (y - cy) + cx);
      const sy = Math.round(-sin * (x - cx) + cos * (y - cy) + cy);
      if (sx >= 0 && sx < w && sy >= 0 && sy < h) out[y * w + x] = mask[sy * w + sx];
    }
  }
  return out;
};

/** Bilinear resize of a grayscale image. */
const resizeGray = (src: Uint8Array | Uint8ClampedArray, w: number, h: number, nw: number, nh: number): Uint8Array => {
  const out = new Uint8Array(nw * nh);
  const xr = w / nw, yr = h / nh;
  for (let y = 0; y < nh; y++) {
    const fy = Math.min(h - 1, (y + 0.5) * yr - 0.5), y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(h - 1, y0 + 1), wy = fy - y0;
    for (let x = 0; x < nw; x++) {
      const fx = Math.min(w - 1, (x + 0.5) * xr - 0.5), x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(w - 1, x0 + 1), wx = fx - x0;
      const top = src[y0 * w + x0] * (1 - wx) + src[y0 * w + x1] * wx;
      const bot = src[y1 * w + x0] * (1 - wx) + src[y1 * w + x1] * wx;
      out[y * nw + x] = top * (1 - wy) + bot * wy;
    }
  }
  return out;
};

/**
 * Find the display inside a larger crop: the row of similar, digit-sized lit shapes with the tallest digits.
 * Returns a gray crop around that row (upscaled), or null if no plausible fare row exists.
 */
const localiseDisplay = (
  gray: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): { gray: Uint8Array; width: number; height: number } | null => {
  // work at a moderate resolution for speed
  const sc = height > 700 ? 600 / height : 1;
  const w = Math.max(40, Math.round(width * sc)), h = Math.max(40, Math.round(height * sc));
  const g = sc === 1 ? Uint8Array.from(gray) : resizeGray(gray, width, height, w, h);
  const mask = segmentMask(g, w, h);
  const cy = (b: Box) => (b.y0 + b.y1) / 2;
  const rowsFound: Box[][] = [];
  // Group segments into digits at a few scales (gaps between bars differ between meters and distances)
  for (const frac of [0.003, 0.006, 0.012]) {
    const d = Math.max(1, Math.round(h * frac));
    const comps = label(dilate(mask, w, h, d), w, h, 0, h)
      .map((b) => ({ x0: b.x0 + d, y0: b.y0 + d, x1: b.x1 - d, y1: b.y1 - d }))
      .filter((b) => b.x1 > b.x0 && b.y1 > b.y0)
      .flatMap((b) => {
        // touching digits form one wide blob: split it at columns with little ink
        const bh = b.y1 - b.y0, bw = b.x1 - b.x0;
        if (bh < h * 0.015 || bh > h * 0.25 || bw <= bh * 1.1) return [b];
        const cols = new Array<number>(bw).fill(0);
        for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) cols[x - b.x0] += mask[y * w + x];
        const peak = Math.max(...cols);
        const pieces: Box[] = [];
        let start = -1;
        for (let x = 0; x <= bw; x++) {
          const ink = x < bw && cols[x] > peak * 0.15;
          if (ink && start < 0) start = x;
          if (!ink && start >= 0) {
            if (x - start >= bh * 0.08) pieces.push({ x0: b.x0 + start, y0: b.y0, x1: b.x0 + x, y1: b.y1 });
            start = -1;
          }
        }
        return pieces.length > 1 ? pieces : [b];
      })
      .filter((b) => {
        const bh = b.y1 - b.y0, bw = b.x1 - b.x0;
        return bh >= h * 0.015 && bh <= h * 0.25 && bw >= bh * 0.1 && bw <= bh * 1.1;
      });
    if (comps.length < 3) continue;
    for (const seed of comps) {
      const sh = seed.y1 - seed.y0;
      const row = comps.filter((b) => Math.abs(cy(b) - cy(seed)) <= 0.4 * sh && Math.abs(b.y1 - b.y0 - sh) <= 0.35 * sh);
      if (row.length < 3) continue;
      const spread = Math.max(...row.map((b) => b.x1)) - Math.min(...row.map((b) => b.x0));
      if (spread > sh * 12) continue; // digits of one display sit close together
      rowsFound.push(row);
    }
  }
  if (!rowsFound.length) return null;
  const rowDigitH = (r: Box[]) => r.reduce((a, b) => a + (b.y1 - b.y0), 0) / r.length;
  const rowScore = (r: Box[]) => r.length * rowDigitH(r);
  const tallest = Math.max(...rowsFound.map(rowDigitH));
  const maxScore = Math.max(...rowsFound.map(rowScore));
  // The fare is the top row of the display. Consider only rows with digits nearly as tall as the tallest and
  // nearly as many of them as the strongest row (so a stray handful of noise shapes does not qualify), then take the highest.
  const topRows = rowsFound.filter((r) => rowDigitH(r) >= tallest * 0.8 && rowScore(r) >= maxScore * 0.7);
  topRows.sort((p, q) => cy(p[0]) - cy(q[0]));
  const topY = topRows.length ? cy(topRows[0][0]) : 0;
  // among rows on that same line, keep the one with the most digits
  const best = topRows.length
    ? topRows.filter((r) => Math.abs(cy(r[0]) - topY) < rowDigitH(r) * 0.6).sort((p, q) => rowScore(q) - rowScore(p))[0]
    : null;
  if (!best) return null;
  const rowH = best.reduce((a, b) => a + (b.y1 - b.y0), 0) / best.length;
  const x0 = Math.max(0, Math.min(...best.map((b) => b.x0)) - Math.round(rowH * 1.0));
  const x1 = Math.min(w, Math.max(...best.map((b) => b.x1)) + Math.round(rowH * 1.0));
  const y0 = Math.max(0, Math.round(cy(best[0]) - rowH * 1.4));
  const y1 = Math.min(h, Math.round(cy(best[0]) + rowH * 1.4));
  const cw = x1 - x0, ch = y1 - y0;
  if (cw < 40 || ch < 40) return null;
  const crop = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) crop[y * cw + x] = g[(y0 + y) * w + (x0 + x)];
  const target = 540, tw = Math.max(40, Math.round(cw * (target / ch)));
  return { gray: resizeGray(crop, cw, ch, tw, target), width: tw, height: target };
};

/** Estimate camera tilt (degrees) by maximising the sharpness of the horizontal-bar row profile. */
const estimateTilt = (mask: Uint8Array, w: number, h: number): number => {
  const f = 4;
  const sw = Math.floor(w / f), sh = Math.floor(h / f);
  const small = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) small[y * sw + x] = mask[y * f * w + x * f];
  let bestDeg = 0, bestScore = -1;
  for (let deg = -10; deg <= 10; deg += 1) {
    const r = rotate(small, sw, sh, deg);
    let score = 0;
    for (let y = 0; y < sh; y++) {
      let c = 0;
      for (let x = 0; x < sw; x++) c += r[y * sw + x];
      score += c * c; // sharp row peaks => horizontal bars are level
    }
    if (score > bestScore) { bestScore = score; bestDeg = deg; }
  }
  return bestDeg;
};

interface Box { x0: number; y0: number; x1: number; y1: number; } // inclusive-exclusive on x1,y1

const label = (mask: Uint8Array, w: number, h: number, y0: number, y1: number): Box[] => {
  const seen = new Uint8Array(w * h);
  const boxes: Box[] = [];
  const stack: number[] = [];
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i] || seen[i]) continue;
      let bx0 = x, bx1 = x, by0 = y, by1 = y;
      stack.push(i);
      seen[i] = 1;
      while (stack.length) {
        const c = stack.pop()!;
        const cy = (c / w) | 0, cx = c - cy * w;
        if (cx < bx0) bx0 = cx; if (cx > bx1) bx1 = cx;
        if (cy < by0) by0 = cy; if (cy > by1) by1 = cy;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < y0 || ny >= y1) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx;
            if (nx < 0 || nx >= w) continue;
            const ni = ny * w + nx;
            if (mask[ni] && !seen[ni]) { seen[ni] = 1; stack.push(ni); }
          }
        }
      }
      boxes.push({ x0: bx0, y0: by0, x1: bx1 + 1, y1: by1 + 1 });
    }
  }
  return boxes;
};

/** Find horizontal bands (rows of text) in the mask; returns [y0, y1) pairs, top to bottom. */
const findBands = (mask: Uint8Array, w: number, h: number): Array<[number, number]> => {
  const rowSum = new Uint32Array(h);
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) s += mask[y * w + x];
    rowSum[y] = s;
  }
  const minRow = Math.max(3, Math.round(w * 0.006));
  const bands: Array<[number, number]> = [];
  let start = -1, lastOn = -1;
  const maxGap = Math.max(2, Math.round(h * 0.05));
  for (let y = 0; y < h; y++) {
    if (rowSum[y] >= minRow) {
      if (start < 0) start = y;
      lastOn = y;
    } else if (start >= 0 && y - lastOn > maxGap) {
      bands.push([start, lastOn + 1]);
      start = -1;
    }
  }
  if (start >= 0) bands.push([start, lastOn + 1]);
  return bands;
};

const sampleSegments = (mask: Uint8Array, w: number, box: Box): { pattern: string; margin: number } => {
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  let pattern = '';
  let margin = 1;
  for (const [name, [zx0, zx1, zy0, zy1]] of Object.entries(ZONES)) {
    const x0 = box.x0 + Math.floor(zx0 * bw), x1 = box.x0 + Math.max(Math.ceil(zx1 * bw), Math.floor(zx0 * bw) + 1);
    const y0 = box.y0 + Math.floor(zy0 * bh), y1 = box.y0 + Math.max(Math.ceil(zy1 * bh), Math.floor(zy0 * bh) + 1);
    const horizontal = name === 'a' || name === 'd' || name === 'g';
    // Thickness-independent test: a lit bar fills most of at least one row (horizontal bars) or column (vertical bars)
    let peak = 0;
    if (horizontal) {
      for (let y = y0; y < y1; y++) {
        let on = 0;
        for (let x = x0; x < x1; x++) on += mask[y * w + x];
        peak = Math.max(peak, on / (x1 - x0));
      }
    } else {
      for (let x = x0; x < x1; x++) {
        let on = 0;
        for (let y = y0; y < y1; y++) on += mask[y * w + x];
        peak = Math.max(peak, on / (y1 - y0));
      }
    }
    if (peak >= LIT_RATIO) pattern += name;
    margin = Math.min(margin, Math.abs(peak - LIT_RATIO) / LIT_RATIO);
  }
  // normalise to alphabetical order
  return { pattern: pattern.split('').sort().join(''), margin: Math.min(1, margin) };
};

/** Read one digit, allowing a few degrees of local tilt (digits across a display tilt slightly differently). */
const readDigitTolerant = (mask: Uint8Array, w: number, h: number, box: Box): { ch: string; margin: number } | null => {
  const bh = box.y1 - box.y0;
  const pad = Math.round(bh * 0.12);
  const x0 = Math.max(0, box.x0 - pad), x1 = Math.min(w, box.x1 + pad);
  const y0 = Math.max(0, box.y0 - pad), y1 = Math.min(h, box.y1 + pad);
  const sw = x1 - x0, sh = y1 - y0;
  const sub = new Uint8Array(sw * sh);
  // keep only pixels belonging to this digit's own box area (plus padding) so neighbours do not leak in
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) sub[y * sw + x] = mask[(y0 + y) * w + (x0 + x)];
  let best: { ch: string; margin: number } | null = null;
  const variants: Array<[number, number]> = [];
  for (const k of [0, 0.12, -0.12, 0.24, -0.24]) for (const deg of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) variants.push([k, deg]);
  for (const [k, deg] of variants) {
    const r = rotate(shear(sub, sw, sh, k), sw, sh, deg);
    let bx0 = sw, bx1 = 0, by0 = sh, by1 = 0;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      if (r[y * sw + x]) { if (x < bx0) bx0 = x; if (x >= bx1) bx1 = x + 1; if (y < by0) by0 = y; if (y >= by1) by1 = y + 1; }
    }
    if (bx1 - bx0 < 10 || by1 - by0 < 10) continue;
    const { pattern, margin } = sampleSegments(r, sw, { x0: bx0, x1: bx1, y0: by0, y1: by1 });
    const ch = PATTERN_LOOKUP[pattern];
    if (ch && (!best || margin > best.margin)) best = { ch, margin };
  }
  return best;
};

const PATTERN_LOOKUP: Record<string, string> = Object.fromEntries(
  Object.entries(PATTERNS).map(([k, v]) => [k.split('').sort().join(''), v]),
);

const decodeWithShear = (baseMask: Uint8Array, w: number, h: number, k: number): SevenSegmentResult | null => {
  const mask = shear(baseMask, w, h, k);
  const bands = findBands(mask, w, h);
  if (!bands.length) return null;
  const tallest = Math.max(...bands.map(([a, b]) => b - a));
  // The fare is the top row of the display; ignore thin noise bands
  const band = bands.find(([a, b]) => b - a >= tallest * 0.5);
  if (!band) return null;
  const [by0, by1] = band;
  const bandH = by1 - by0;
  if (bandH < 20) return null;

  // Decimal points: small, roughly square blobs near the baseline. Take them out before grouping digits so
  // they cannot merge with a neighbouring digit.
  const raw = label(mask, w, h, by0, by1);
  const dotBoxes = raw.filter((b) => {
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const aspect = bw / bh;
    return bh <= bandH * 0.3 && bw <= bandH * 0.3 && bh >= bandH * 0.04 && aspect >= 0.5 && aspect <= 2 && b.y1 >= by1 - bandH * 0.3;
  });
  const noDots = Uint8Array.from(mask);
  for (const b of dotBoxes) for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) noDots[y * w + x] = 0;

  const d = Math.max(1, Math.round(bandH * 0.03));
  const dil = dilate(noDots, w, h, d);
  const comps = label(dil, w, h, by0, by1)
    .map((b) => ({ x0: b.x0 + d, y0: b.y0 + d, x1: b.x1 - d, y1: b.y1 - d })) // undo dilation growth
    .filter((b) => b.x1 > b.x0 && b.y1 > b.y0);

  // A lit shape touching the left/right edge of the crop is probably a cut-off digit: do not guess
  const clipped = comps.some((b) => (b.x0 <= 1 || b.x1 >= w - 1) && b.y1 - b.y0 >= bandH * 0.25);
  if (clipped) return null;

  const digitBoxes = comps.filter((b) => b.y1 - b.y0 >= bandH * 0.6);
  if (digitBoxes.length < 2 || digitBoxes.length > 6) return null;
  digitBoxes.sort((a, b) => a.x0 - b.x0);

  const medianH = [...digitBoxes].sort((a, b) => (a.y1 - a.y0) - (b.y1 - b.y0))[Math.floor(digitBoxes.length / 2)];
  const refH = medianH.y1 - medianH.y0;

  let text = '';
  let minMargin = 1;
  for (let i = 0; i < digitBoxes.length; i++) {
    let box = digitBoxes[i];
    const bh = box.y1 - box.y0;
    if (Math.abs(bh - refH) > refH * 0.25) return null;
    const bw = box.x1 - box.x0;
    let ch: string | undefined;
    if (bw < refH * 0.35) {
      // a "1": only the right-hand bars are lit; widen the box to a full digit cell ending at its right edge
      const cell = Math.round(refH * 0.6);
      box = { ...box, x0: box.x1 - cell };
      const { pattern, margin } = sampleSegments(mask, w, { ...box, x0: Math.max(0, box.x0) });
      ch = pattern === 'bc' ? '1' : undefined;
      minMargin = Math.min(minMargin, margin);
    } else {
      const read = readDigitTolerant(noDots, w, h, box);
      ch = read?.ch;
      if (read) minMargin = Math.min(minMargin, read.margin);
    }
    if (!ch) return null;
    text += ch;
    // decimal point between this digit and the next (or after, for the last)
    const next = digitBoxes[i + 1];
    const dot = dotBoxes.find((p) => p.x0 >= digitBoxes[i].x1 - refH * 0.1 && (!next || p.x1 <= next.x0 + refH * 0.1));
    if (dot && i < digitBoxes.length - 1) text += '.';
  }

  // Plausibility: Mumbai meters show whole rupees (two decimals, normally .00; .50 tolerated)
  const digitsOnly = text.replace('.', '');
  const dotAt = text.indexOf('.');
  if (digitsOnly.length >= 4 || dotAt >= 0) {
    const decimals = dotAt >= 0 ? text.slice(dotAt + 1) : digitsOnly.slice(-2);
    if (decimals !== '00' && decimals !== '50' && decimals !== '0' && decimals !== '5') return null;
  }
  return { text, confidence: Math.max(0.5, Math.min(1, 0.6 + 0.4 * minMargin)), digits: digitBoxes.length };
};

/**
 * Decode the fare from a grayscale crop of the meter display.
 * Returns null when no confident seven-segment reading is found.
 */
const decodeCore = (
  gray: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): SevenSegmentResult | null => {
  if (width < 40 || height < 40) return null;
  const mask = segmentMask(gray, width, height);
  // Level the display (camera tilt), then read. Fall back to neighbouring angles and italic slants.
  const tilt = estimateTilt(mask, width, height);
  let best: SevenSegmentResult | null = null;
  const consider = (res: SevenSegmentResult | null) => {
    if (res && (!best || res.confidence > best.confidence)) best = res;
  };
  for (const deg of [tilt, tilt - 1, tilt + 1, tilt - 2, tilt + 2, 0]) {
    consider(decodeWithShear(rotate(mask, width, height, deg), width, height, 0));
    if (best && (best as SevenSegmentResult).confidence >= 0.8) return best;
  }
  if (best && (best as SevenSegmentResult).confidence >= MIN_CONFIDENCE) return best;
  const levelled = rotate(mask, width, height, tilt);
  for (const k of [0.12, -0.12, 0.24, -0.24]) {
    consider(decodeWithShear(levelled, width, height, k));
    if (best) break;
  }
  // Weak readings are not trusted: the caller falls back to cloud OCR / Tesseract / manual entry
  return best && (best as SevenSegmentResult).confidence >= MIN_CONFIDENCE ? best : null;
};

/**
 * Decode the fare from a grayscale crop of the meter display.
 * Tries the crop as given (display filling the frame), then locates a small display inside a larger crop.
 * Returns null when no confident seven-segment reading is found.
 */
export const decodeSevenSegment = (
  gray: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): SevenSegmentResult | null => {
  const plausible = (r: SevenSegmentResult | null, strict: boolean): SevenSegmentResult | null => {
    if (!r) return null;
    const digitsOnly = r.text.replace('.', '');
    if (digitsOnly.startsWith('0')) return null; // a fare never starts with 0 (this is usually the wait-time row)
    if (strict && digitsOnly.length < 4) return null; // located readings must show the two decimals
    return r;
  };
  const direct = plausible(decodeCore(gray, width, height), false);
  if (direct) return direct;
  const located = localiseDisplay(gray, width, height);
  return located ? plausible(decodeCore(located.gray, located.width, located.height), true) : null;
};

