// Reads the fare off a photo of an auto-rickshaw meter (red / orange LED, seven-segment digits).
//
// 1. Turn the photo into "how lit is this pixel" maps: redness (normal LED), brightness inside the red glow
//    (over-exposed LED, where the digits burn white-yellow on a red glow) and plain brightness.
// 2. Find rows of digit-shaped lit blobs; the fare is the top row of the tallest digits.
// 3. Straighten the row (LED digits are slanted), split it into digits by empty columns, and score each
//    digit's seven bars against the ten digit patterns.
// 4. Meters always show two decimals, so "13000" is ₹130.00.
// Runs on the phone in a few tens of milliseconds, offline.

export interface MeterRead { text: string; value: number; confidence: number }

type Mask = Uint8Array;

const otsu = (v: Float32Array, lo = 0): number => {
  const hist = new Float64Array(256);
  let n = 0;
  for (let i = 0; i < v.length; i++) if (v[i] > lo) { hist[Math.min(255, v[i] | 0)]++; n++; }
  if (!n) return 255;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, t = lo;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = n - wB;
    if (!wF) break;
    sB += i * hist[i];
    const d = sB / wB - (sum - sB) / wF;
    const b = wB * wF * d * d;
    if (b > best) { best = b; t = i; }
  }
  return t;
};

// Box filter count of mask pixels in a (2r+1)² window, via an integral image
const boxCount = (m: Mask, w: number, h: number, r: number): Int32Array => {
  const W = w + 1, I = new Int32Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = 0; x < w; x++) { s += m[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s; }
  }
  const out = new Int32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0];
    }
  }
  return out;
};
const dilate = (m: Mask, w: number, h: number, r: number): Mask => {
  if (r <= 0) return m;
  const c = boxCount(m, w, h, r), o = new Uint8Array(m.length);
  for (let i = 0; i < o.length; i++) o[i] = c[i] > 0 ? 1 : 0;
  return o;
};

interface Box { x0: number; y0: number; x1: number; y1: number; n: number }

const components = (m: Mask, w: number, h: number): Box[] => {
  const seen = new Uint8Array(m.length), out: Box[] = [], st: number[] = [];
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || seen[s]) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
    seen[s] = 1; st.push(s);
    while (st.length) {
      const c = st.pop()!, cy = (c / w) | 0, cx = c - cy * w;
      n++;
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = cy + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          if (nx < 0 || nx >= w) continue;
          const ni = ny * w + nx;
          if (m[ni] && !seen[ni]) { seen[ni] = 1; st.push(ni); }
        }
      }
    }
    out.push({ x0, y0, x1: x1 + 1, y1: y1 + 1, n });
  }
  return out;
};

// ── digit patterns: a top, b top-right, c bottom-right, d bottom, e bottom-left, f top-left, g middle
const DIGITS: Array<[string, string]> = [
  ['0', 'abcdef'], ['2', 'abdeg'], ['3', 'abcdg'], ['4', 'bcfg'], ['5', 'acdfg'],
  ['6', 'acdefg'], ['6', 'cdefg'], ['7', 'abc'], ['7', 'abcf'], ['8', 'abcdefg'], ['9', 'abcdfg'], ['9', 'abcfg'],
];
const SEGS = 'abcdefg';
// zone per segment: [x0, x1, y0, y1] as fractions of the digit box; horizontal bars test rows, vertical bars columns
const ZONE: Record<string, [number, number, number, number, boolean]> = {
  a: [0.3, 0.7, 0, 0.22, true], g: [0.3, 0.7, 0.36, 0.64, true], d: [0.3, 0.7, 0.78, 1, true],
  f: [0, 0.38, 0.18, 0.4, false], b: [0.62, 1, 0.18, 0.4, false],
  e: [0, 0.38, 0.6, 0.82, false], c: [0.62, 1, 0.6, 0.82, false],
};

const segValue = (m: Mask, w: number, b: { x0: number; x1: number; y0: number; y1: number }, s: string) => {
  const [fx0, fx1, fy0, fy1, horiz] = ZONE[s];
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
  const x0 = b.x0 + Math.floor(fx0 * bw), x1 = Math.max(x0 + 1, b.x0 + Math.ceil(fx1 * bw));
  const y0 = b.y0 + Math.floor(fy0 * bh), y1 = Math.max(y0 + 1, b.y0 + Math.ceil(fy1 * bh));
  // a lit bar crosses the middle of its zone: length of the lit run through the zone's middle line,
  // best over the bar's width (ends of neighbouring bars poke into a zone but don't reach its middle)
  let best = 0;
  if (horiz) {
    const mx = (x0 + x1) >> 1;
    for (let y = y0; y < y1; y++) {
      if (!m[y * w + mx]) continue;
      let l = mx, r = mx;
      while (l > x0 && m[y * w + l - 1]) l--;
      while (r < x1 - 1 && m[y * w + r + 1]) r++;
      best = Math.max(best, (r - l + 1) / (x1 - x0));
    }
  } else {
    const my = (y0 + y1) >> 1;
    for (let x = x0; x < x1; x++) {
      if (!m[my * w + x]) continue;
      let t = my, d = my;
      while (t > y0 && m[(t - 1) * w + x]) t--;
      while (d < y1 - 1 && m[(d + 1) * w + x]) d++;
      best = Math.max(best, (d - t + 1) / (y1 - y0));
    }
  }
  return best;
};

const classify = (m: Mask, w: number, b: { x0: number; x1: number; y0: number; y1: number }) => {
  const v: Record<string, number> = {};
  for (const s of SEGS) v[s] = segValue(m, w, b, s);
  let best = '', bs = 1e9, second = 1e9;
  for (const [d, p] of DIGITS) {
    let sc = 0;
    for (const s of SEGS) sc += p.includes(s) ? 1 - Math.min(1, v[s] / 0.7) : Math.max(0, (v[s] - 0.25) / 0.45);
    if (sc < bs) { if (d !== best) second = bs; bs = sc; best = d; } else if (sc < second && d !== best) second = sc;
  }
  return { d: best, cost: bs, margin: second - bs };
};

/** Shear a sub-image mask horizontally by k (x += k * (cy - y)), to make slanted digits upright. */
const shear = (m: Mask, w: number, h: number, k: number): Mask => {
  const o = new Uint8Array(m.length), cy = h / 2;
  for (let y = 0; y < h; y++) {
    const dx = Math.round(k * (cy - y));
    for (let x = 0; x < w; x++) if (m[y * w + x]) { const nx = x - dx; if (nx >= 0 && nx < w) o[y * w + nx] = 1; }
  }
  return o;
};

interface Row { boxes: Box[]; h: number; cy: number; x0: number; x1: number }

const findRows = (m: Mask, w: number, h: number, r: number): Row[] => {
  const minH = Math.max(10, h * 0.025);
  const cand = components(dilate(m, w, h, r), w, h)
    .map((b) => ({ ...b, x0: b.x0 + r, y0: b.y0 + r, x1: b.x1 - r, y1: b.y1 - r }))
    .filter((b) => {
      const bh = b.y1 - b.y0, bw = b.x1 - b.x0;
      return bh >= minH && bh <= h * 0.6 && bw > 0 && bh / bw >= 0.25 && bh / bw <= 9;
    });
  const rows: Row[] = [], seen = new Set<string>();
  for (const s of cand) {
    const sh = s.y1 - s.y0, scy = (s.y0 + s.y1) / 2;
    const same = cand.filter((b) => {
      const bh = b.y1 - b.y0;
      return Math.abs(bh - sh) <= 0.3 * sh && Math.abs((b.y0 + b.y1) / 2 - scy) <= 0.3 * sh;
    }).sort((p, q) => p.x0 - q.x0);
    // keep the chain around the seed whose gaps are digit-sized
    const i = same.indexOf(s);
    let lo = i, hi = i;
    while (lo > 0 && same[lo].x0 - same[lo - 1].x1 <= sh * 1.3) lo--;
    while (hi < same.length - 1 && same[hi + 1].x0 - same[hi].x1 <= sh * 1.3) hi++;
    const boxes = same.slice(lo, hi + 1);
    const width = boxes[boxes.length - 1].x1 - boxes[0].x0;
    if (width < sh * 1.1) continue; // need room for at least two digits
    const key = `${boxes[0].x0},${boxes[0].y0},${boxes.length}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const hh = boxes.reduce((a, b) => a + b.y1 - b.y0, 0) / boxes.length;
    rows.push({ boxes, h: hh, cy: boxes.reduce((a, b) => a + (b.y0 + b.y1) / 2, 0) / boxes.length, x0: boxes[0].x0, x1: boxes[boxes.length - 1].x1 });
  }
  return rows;
};

/** Decode one row: crop it from the brightness map (digits are the brightest thing in a lit display), enlarge
 * small digits, threshold locally, straighten, read. */
const decodeRow = (lum: Float32Array, w: number, h: number, row: Row): MeterRead | null => {
  const pad = Math.round(row.h * 1.0);
  const X0 = Math.max(0, row.x0 - pad), X1 = Math.min(w, row.x1 + pad);
  const Y0 = Math.max(0, Math.round(row.cy - row.h * 0.75)), Y1 = Math.min(h, Math.round(row.cy + row.h * 0.75));
  const sw = X1 - X0, shh = Y1 - Y0;
  if (sw < 10 || shh < 10) return null;
  const sc = Math.max(1, Math.min(4, 64 / row.h));
  const cw = Math.round(sw * sc), ch = Math.round(shh * sc);
  const sub = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    const fy = Math.min(shh - 1, Math.max(0, (y + 0.5) / sc - 0.5)), y0 = fy | 0, y1 = Math.min(shh - 1, y0 + 1), wy = fy - y0;
    for (let x = 0; x < cw; x++) {
      const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / sc - 0.5)), x0 = fx | 0, x1 = Math.min(sw - 1, x0 + 1), wx = fx - x0;
      const a = lum[(Y0 + y0) * w + X0 + x0], b = lum[(Y0 + y0) * w + X0 + x1], c = lum[(Y0 + y1) * w + X0 + x0], d = lum[(Y0 + y1) * w + X0 + x1];
      sub[y * cw + x] = (a * (1 - wx) + b * wx) * (1 - wy) + (c * (1 - wx) + d * wx) * wy;
    }
  }
  const tries: MeterRead[] = [];
  const t0 = otsu(sub);
  let hi = 0;
  for (let i = 0; i < sub.length; i++) if (sub[i] > hi) hi = sub[i];
  for (const t of [t0, (t0 + hi) / 2, t0 * 0.85, t0 + (hi - t0) * 0.25, t0 + (hi - t0) * 0.7]) {
    const m0 = new Uint8Array(cw * ch);
    for (let i = 0; i < m0.length; i++) m0[i] = sub[i] > t ? 1 : 0;
    // most upright slant = fewest inked columns
    let bestK = 0, bestCols = 1e9;
    for (let k = -0.1; k <= 0.36; k += 0.04) {
      const s = shear(m0, cw, ch, k);
      let cols = 0;
      for (let x = 0; x < cw; x++) { let c = 0; for (let y = 0; y < ch; y++) c += s[y * cw + x]; if (c > ch * 0.04) cols++; }
      if (cols < bestCols - 1) { bestCols = cols; bestK = k; }
    }
    const sm = shear(m0, cw, ch, bestK);
    const r = readDigits(sm, cw, ch, row.h * sc);
    if (r) tries.push(r);
  }
  if (!tries.length) return null;
  // the reading most thresholds agree on
  const votes = new Map<string, number>();
  for (const t of tries) votes.set(t.text, (votes.get(t.text) || 0) + 1 + t.confidence * 0.5);
  const top = [...votes.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return tries.filter((t) => t.text === top).sort((p, q) => q.confidence - p.confidence)[0];
};

const readDigits = (m: Mask, w: number, h: number, digitH: number): MeterRead | null => {
  const rowInk = new Int32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rowInk[y] += m[y * w + x];
  const rowMin = Math.max(2, w * 0.01);
  // bands of ink rows (labels above, the second row below and specks are separate bands)
  const bands: Array<[number, number]> = [];
  const gapMax = Math.max(1, Math.round(h * 0.025));
  let start = -1, last = -1;
  for (let y = 0; y <= h; y++) {
    const on = y < h && rowInk[y] >= rowMin;
    if (on) { if (start < 0) start = y; last = y; }
    if (start >= 0 && ((!on && y - last > gapMax) || y === h)) { bands.push([start, last + 1]); start = -1; }
  }
  const tallest = Math.max(0, ...bands.map(([a, b]) => b - a));
  let best: MeterRead | null = null, bs = -1;
  for (const [a, b] of bands) {
    if (b - a < Math.max(tallest * 0.45, digitH * 0.35)) continue;
    const r = readBand(m, w, h, a, b);
    const sc = r ? r.confidence + (/(00|50)$/.test(r.text) ? 0.3 : 0) + (b - a) / h * 0.3 : -1;
    if (r && sc > bs) { bs = sc; best = r; }
  }
  return best;
};

const readBand = (m0: Mask, w: number, h: number, yTop: number, yBot: number): MeterRead | null => {
  const m = m0;
  const colInk = new Int32Array(w);
  {
    // split on the upper 78% of the band: decimal points sit at the bottom and would join two digits
    const yCut = yTop + Math.round((yBot - yTop) * 0.78);
    for (let y = yTop; y < yCut; y++) for (let x = 0; x < w; x++) colInk[x] += m[y * w + x];
    // columns that carry on well above / below the digits are the display frame or a glare streak: blank them
    const outside = h - (yBot - yTop);
    if (outside > 4) for (let x = 0; x < w; x++) {
      let o = 0;
      for (let y = 0; y < h; y++) if ((y < yTop || y >= yBot) && m[y * w + x]) o++;
      if (o > outside * 0.45) colInk[x] = 0;
    }
  }
  // runs of inked columns = digits (and dots)
  const runs: Array<[number, number]> = [];
  let start = -1;
  const colMin = Math.max(1, (yBot - yTop) * 0.06);
  for (let x = 0; x <= w; x++) {
    const ink = x < w && colInk[x] >= colMin;
    if (ink && start < 0) start = x;
    if (!ink && start >= 0) { runs.push([start, x]); start = -1; }
  }
  const H = yBot - yTop;
  // LED bars of one digit leave hairline gaps between them; join runs closer than a digit gap
  for (let i = runs.length - 1; i > 0; i--) if (runs[i][0] - runs[i - 1][1] < H * 0.11) { runs[i - 1][1] = runs[i][1]; runs.splice(i, 1); }
  const parts: Array<{ x0: number; x1: number; y0: number; y1: number }> = [];
  const tight = (a: number, b: number) => {
    // a decimal point stuck to a digit's corner: trim end columns whose ink sits only at the very bottom
    const lowOnly = (x: number) => { for (let y = yTop; y < yBot - H * 0.26; y++) if (m[y * w + x]) return false; return true; };
    while (b - a > H * 0.3 && lowOnly(b - 1)) b--;
    while (b - a > H * 0.3 && lowOnly(a)) a++;
    let y0 = h, y1 = 0;
    for (let y = yTop; y < yBot; y++) for (let x = a; x < b; x++) if (m[y * w + x]) { if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
    return { x0: a, x1: b, y0, y1 };
  };
  for (const [a, b] of runs) {
    const t = tight(a, b);
    if (t.y1 - t.y0 < H * 0.45) continue; // a dot, a speck or glow
    const bw = b - a;
    // touching digits (glow): split evenly into digit-width pieces
    const n = bw > H * 0.95 ? Math.round(bw / (H * 0.62)) : 1;
    for (let i = 0; i < n; i++) {
      const p = n === 1 ? t : tight(a + Math.round((bw * i) / n), a + Math.round((bw * (i + 1)) / n));
      // a digit spans most of the band; "1", "4", "7" may stop a little short at one end
      if (p.y1 - p.y0 >= H * 0.45) parts.push(p);
    }
  }
  // keep the run of evenly spaced digits; far-off shapes are the frame or another field
  {
    const groups: (typeof parts)[] = [];
    for (const p of parts) {
      const g = groups[groups.length - 1];
      if (g && p.x0 - g[g.length - 1].x1 <= H * 0.75) g.push(p); else groups.push([p]);
    }
    const mid = w / 2;
    groups.sort((a, b) => b.length - a.length || Math.abs((a[0].x0 + a[a.length - 1].x1) / 2 - mid) - Math.abs((b[0].x0 + b[b.length - 1].x1) / 2 - mid));
    parts.splice(0, parts.length, ...(groups[0] || []));
  }
  if (parts.length < 2 || parts.length > 7) return null;
  // a lit shape cut by the strip edge is a partial digit: don't guess
  if (parts[0].x0 <= 0 || parts[parts.length - 1].x1 >= w) return null;
  // digits of one display share a width; a "1" is a thin full-height bar
  const wide = parts.filter((p) => p.x1 - p.x0 >= H * 0.32).map((p) => p.x1 - p.x0).sort((a, b) => a - b);
  if (!wide.length) return null;
  const medW = wide[wide.length >> 1];
  if (wide.some((x) => x > medW * 1.5 || x < medW * 0.55)) return null;
  // read every shape; a shape that isn't a clean digit can only be dropped from either end
  const reads: Array<{ ch: string; conf: number } | null> = parts.map((p) => {
    const pw = p.x1 - p.x0;
    if (pw < H * 0.32) {
      if (pw > medW * 0.5) return null;
      let rowsOn = 0;
      for (let y = yTop; y < yBot; y++) { let on = 0; for (let x = p.x0; x < p.x1; x++) on += m[y * w + x]; if (on) rowsOn++; }
      const cover = rowsOn / H;
      return cover >= 0.62 ? { ch: '1', conf: cover } : null;
    }
    let lit = 0;
    for (let y = p.y0; y < p.y1; y++) for (let x = p.x0; x < p.x1; x++) lit += m[y * w + x];
    if (lit / ((p.y1 - p.y0) * pw) > 0.66) return null; // glow, not bars
    const c = classify(m, w, p);
    if (c.cost > 1.6) return null;
    return { ch: c.d, conf: Math.max(0, 1 - c.cost / 2) * Math.min(1, 0.5 + c.margin / 2) };
  });
  let best: MeterRead | null = null, bestScore = -1e9;
  for (let i = 0; i < reads.length; i++) for (let j = reads.length; j >= i + 3; j--) {
    if (i > 1 || reads.length - j > 2) continue; // trim at most one shape at the start, two at the end
    const win0 = reads.slice(i, j).map((r) => r?.ch ?? '?').join('');
    // only drop doubtful shapes, or trailing frame / label marks after a clean ".00"
    if ((i === 1 && reads[0] && reads[0].conf >= 0.6) || (j < reads.length && !win0.endsWith('00') && reads[j] && reads[j]!.conf >= 0.6)) continue;
    const win = reads.slice(i, j);
    if (win.some((r) => !r)) continue;
    const text = win.map((r) => r!.ch).join('');
    if (text[0] === '0') continue;
    const conf = Math.min(...win.map((r) => r!.conf));
    const value = parseInt(text.slice(0, -2), 10) + parseInt(text.slice(-2), 10) / 100;
    if (!(value >= 10 && value <= 5000)) continue;
    const score = conf + (/(00|50)$/.test(text) ? 0.5 : 0) - (reads.length - (j - i)) * 0.2;
    if (score > bestScore) { bestScore = score; best = { text: `${text.slice(0, -2)}.${text.slice(-2)}`, value, confidence: conf }; }
  }
  return best;
};

/**
 * Read the fare from RGB(A) pixels. `channels` is 3 or 4.
 * Returns the best confident reading, or null.
 */
export function readMeterPixels(px: Uint8Array | Uint8ClampedArray, w: number, h: number, channels = 4): MeterRead | null {
  const N = w * h;
  const red = new Float32Array(N), lum = new Float32Array(N), grn = new Float32Array(N);
  for (let i = 0, p = 0; i < N; i++, p += channels) {
    const r = px[p], g = px[p + 1], b = px[p + 2];
    red[i] = r > 110 ? Math.max(0, Math.min(255, (r - 0.55 * g - 0.45 * b) * 1.3)) : 0;
    // brightness of warm light only (LED red / orange / burnt-out yellow), so a white meter face doesn't count
    lum[i] = (0.3 * r + 0.59 * g + 0.11 * b) * Math.min(1, Math.max(0, r - b - 15) / 50);
    grn[i] = g;
  }
  // inside the red glow, the digits are the brightest part (over-exposed photos)
  const glow = dilate(Uint8Array.from(red, (v) => (v > 90 ? 1 : 0)), w, h, Math.max(2, Math.round(h * 0.01)));
  const core = new Float32Array(N);
  for (let i = 0; i < N; i++) core[i] = glow[i] ? grn[i] : 0;

  const results: Array<MeterRead & { score: number }> = [];
  for (const f of [red, core, lum]) {
    const t = otsu(f, 8);
    if (t >= 250) continue;
    const m = new Uint8Array(N);
    let on = 0;
    for (let i = 0; i < N; i++) if (f[i] > t) { m[i] = 1; on++; }
    if (on < 50 || on > N * 0.4) continue;
    for (const rf of [0.004, 0.009]) {
      const rows = findRows(m, w, h, Math.max(1, Math.round(h * rf)));
      if (!rows.length) continue;
      const maxH = Math.max(...rows.map((r) => r.h));
      // fare = top row among the tallest
      const order = rows.filter((r) => r.h >= maxH * 0.7).sort((p, q) => p.cy - q.cy);
      for (const row of order.slice(0, 4)) {
        const res = decodeRow(lum, w, h, row);
        if (res) { results.push({ ...res, score: res.confidence + (row === order[0] ? 0.15 : 0) + (/\.(00|50)$/.test(res.text) ? 0.4 : 0) }); break; }
      }
    }
  }
  if (!results.length) return null;
  // agreement between maps counts for a lot
  const votes = new Map<string, number>();
  for (const r of results) votes.set(r.text, (votes.get(r.text) || 0) + r.score);
  const [text] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
  const best = results.filter((r) => r.text === text).sort((a, b) => b.confidence - a.confidence)[0];
  return best.confidence >= 0.35 ? { text: best.text, value: best.value, confidence: best.confidence } : null;
}

/** Combine readings of the same photo at several sizes: the fare most sizes agree on wins. */
export function voteReadings(reads: Array<MeterRead | null>): MeterRead | null {
  const tally = new Map<string, { score: number; best: MeterRead }>();
  for (const r of reads) {
    if (!r) continue;
    const t = tally.get(r.text) || { score: 0, best: r };
    t.score += r.confidence + (/\.(00|50)$/.test(r.text) ? 0.3 : -0.3);
    if (r.confidence > t.best.confidence) t.best = r;
    tally.set(r.text, t);
  }
  // A lost leading digit is the usual mistake ("67.00" for "267.00"), an invented one is rare:
  // a reading that is the tail of a longer one counts for the longer one.
  for (const [a, ta] of [...tally.entries()]) {
    const longer = [...tally.entries()].filter(([b]) => b.length > a.length && b.endsWith(a)).sort((x, y) => y[1].score - x[1].score)[0];
    if (longer) { longer[1].score += ta.score; tally.delete(a); }
  }
  // Meters show .00 (rarely .50). Any other ending must be seen by at least two views of the photo, or we ask the user.
  const count = (text: string) => reads.filter((r) => r?.text === text).length;
  const digits = (t: string) => t.replace('.', '');
  const round = [...tally.values()].filter((t) => /\.(00|50)$/.test(t.best.text)).map((t) => digits(t.best.text));
  const top = [...tally.values()].filter((t) => /\.(00|50)$/.test(t.best.text)
    || (count(t.best.text) >= 3 && !round.some((r) => r.startsWith(digits(t.best.text))))) // "11.90" is "119.00" cut short
    .sort((a, b) => b.score - a.score)[0];
  return top ? top.best : null;
}
