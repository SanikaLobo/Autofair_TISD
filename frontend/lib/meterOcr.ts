// Reading the fare off an auto meter. Several readers, fastest and most reliable first:
// 1. our LED meter reader (lib/meterReader.ts): finds the fare row and reads each seven-segment digit,
//    at several sizes, voting; runs in a background worker, offline
// 2. Google ML Kit text recognition (Android app only, on the phone, works offline)
// 3. OCR.space through our backend (when there is one)
// 4. Tesseract (offline, in the page) as the last resort
// Each tries the guide-box crop first and then the whole frame, so a meter outside the box still reads.
import { AutoFairNative } from './autofairNative';
import { readMeterPixels, voteReadings, type MeterRead } from './meterReader';
import { extractFareFromText } from './meterText';
import { isNative } from './native';
import { IS_MOBILE_BUILD } from './platform';
import { DEMO_MODE } from './demoData';
import { ocrApi } from './api';

export interface MeterReading { value: number; engine: 'sevenseg' | 'mlkit' | 'cloud' | 'tesseract'; text: string }

// The guide box drawn over the camera (keep in sync with the scan screen)
export const GUIDE = { x: 0.08, y: 0.32, w: 0.84, h: 0.3 };

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('This image could not be opened. Try another photo.'));
  img.src = src;
});

const canvasOf = (src: CanvasImageSource, w: number, h: number, crop?: typeof GUIDE, scale = 1) => {
  const sx = crop ? w * crop.x : 0, sy = crop ? h * crop.y : 0, sw = crop ? w * crop.w : w, sh = crop ? h * crop.h : h;
  const c = document.createElement('canvas');
  c.width = Math.round(sw * scale);
  c.height = Math.round(sh * scale);
  c.getContext('2d', { willReadFrequently: true })!.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
};

type Job = { px: Uint8ClampedArray; w: number; h: number };
const jobOf = (c: HTMLCanvasElement): Job => {
  const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
  return { px: d.data, w: d.width, h: d.height };
};

let worker: Worker | null | undefined;
let jobId = 0;
const pending = new Map<number, (r: MeterRead | null) => void>();
const getWorker = () => {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./meterWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { pending.get(e.data.id)?.(e.data.result); pending.delete(e.data.id); };
    worker.onerror = () => { worker = null; pending.forEach((f) => f(null)); pending.clear(); };
  } catch { worker = null; }
  return worker;
};

/** Read the fare from one or more views of the photo (in the background worker when possible). */
const ledRead = (canvases: HTMLCanvasElement[]): Promise<MeterReading | null> => {
  const jobs = canvases.filter((c) => c.width > 30 && c.height > 30).map(jobOf);
  const done = (r: MeterRead | null): MeterReading | null => (r ? { value: r.value, engine: 'sevenseg', text: r.text } : null);
  const w = getWorker();
  if (!w) return Promise.resolve(done(voteReadings(jobs.map((j) => readMeterPixels(j.px, j.w, j.h, 4)))));
  return new Promise((resolve) => {
    const id = ++jobId;
    const timer = setTimeout(() => { pending.delete(id); resolve(null); }, 15000);
    pending.set(id, (r) => { clearTimeout(timer); resolve(done(r)); });
    w.postMessage({ id, jobs }, jobs.map((j) => j.px.buffer));
  });
};

/** The image scaled so its longer side is `side` px (crop optional, as fractions). */
const view = (src: CanvasImageSource, w: number, h: number, side: number, crop?: typeof GUIDE) => {
  const cw = crop ? w * crop.w : w, ch = crop ? h * crop.h : h;
  return canvasOf(src, w, h, crop, side / Math.max(cw, ch));
};
const CENTRE = { x: 0.15, y: 0.15, w: 0.7, h: 0.7 };

/** Every line on its own first (the fare row), then all the text together. */
const fareFromLines = (text: string) => {
  for (const line of text.split('\n')) {
    const v = extractFareFromText(line);
    if (v != null) return v;
  }
  return extractFareFromText(text);
};

const mlkit = async (c: HTMLCanvasElement): Promise<MeterReading | null> => {
  if (!isNative()) return null;
  try {
    const { text } = await AutoFairNative.readText({ image: c.toDataURL('image/jpeg', 0.85).split(',')[1] });
    const value = fareFromLines(text);
    return value != null ? { value, engine: 'mlkit', text } : null;
  } catch { return null; }
};

const cloud = async (c: HTMLCanvasElement): Promise<MeterReading | null> => {
  if (DEMO_MODE) return null;
  try {
    const res = await ocrApi.scanMeter({ image: c.toDataURL('image/jpeg', 0.9) });
    const value = res.success ? fareFromLines(res.text || '') : null;
    return value != null ? { value, engine: 'cloud', text: res.text } : null;
  } catch { return null; }
};

let tess: Promise<any> | null = null;
const tesseract = async (c: HTMLCanvasElement): Promise<MeterReading | null> => {
  try {
    if (!tess) tess = (async () => {
      const { createWorker } = await import('tesseract.js');
      const local = `${window.location.origin}/ocr`;
      const w = IS_MOBILE_BUILD
        ? await createWorker('eng', 1, { workerPath: `${local}/worker.min.js`, corePath: `${local}/tesseract-core-simd-lstm.wasm.js`, langPath: local, gzip: false, workerBlobURL: false })
        : await createWorker('eng');
      await w.setParameters({ tessedit_char_whitelist: '0123456789.', tessedit_pageseg_mode: '6' as any });
      return w;
    })();
    const { data } = await (await tess).recognize(c);
    const value = fareFromLines(data.text || '');
    return value != null ? { value, engine: 'tesseract', text: data.text } : null;
  } catch { tess = null; return null; }
};

/** A photo (data URL) → the fare, or null if no reader could find one. */
export async function readMeterPhoto(src: string): Promise<MeterReading | null> {
  const img = await loadImage(src);
  const w = img.naturalWidth, h = img.naturalHeight;
  // the whole photo at three sizes, plus the middle and the guide box (a framed meter reads best)
  const led = await ledRead([view(img, w, h, 600), view(img, w, h, 800), view(img, w, h, 1100), view(img, w, h, 700, CENTRE), view(img, w, h, 700, GUIDE)]);
  if (led) return led;
  const scale = Math.min(1, 1600 / Math.max(w, h));
  const full = canvasOf(img, w, h, undefined, scale);
  const box = canvasOf(full, w * scale, h * scale, GUIDE, 2);
  return (await mlkit(box)) || (await mlkit(full)) || (await cloud(box)) || (await tesseract(box));
}

/** One live camera frame → a quick reading (LED reader on the guide box, then ML Kit on the phone). */
let frameNo = 0;
/** The part of the frame inside the guide box when the preview is zoomed in digitally by `zoom`. */
export const zoomed = (g: typeof GUIDE, zoom: number) => zoom <= 1 ? g : ({ x: 0.5 + (g.x - 0.5) / zoom, y: 0.5 + (g.y - 0.5) / zoom, w: g.w / zoom, h: g.h / zoom });

export async function readMeterFrame(video: HTMLVideoElement, zoom = 1): Promise<MeterReading | null> {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  frameNo++;
  const views = [view(video, w, h, 640, zoomed(GUIDE, zoom))];
  if (frameNo % 2 === 0) views.push(zoom > 1 ? view(video, w, h, 720, zoomed({ x: 0, y: 0, w: 1, h: 1 }, zoom)) : view(video, w, h, 720)); // now and then the whole frame, for a meter outside the box
  const led = await ledRead(views);
  if (led) return led;
  if (isNative() && frameNo % 2 === 1) return mlkit(views[0]);
  return !isNative() && frameNo % 6 === 0 ? tesseract(views[0]) : null;
}

/** The current camera frame as a photo (for the shutter button). */
export const snapshot = (video: HTMLVideoElement) => canvasOf(video, video.videoWidth, video.videoHeight).toDataURL('image/jpeg', 0.92);
