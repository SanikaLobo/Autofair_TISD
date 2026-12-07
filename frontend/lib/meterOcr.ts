// Reading the fare off an auto meter. Several readers, fastest and most reliable first:
// 1. our seven-segment reader (meters use 7-segment digits; on the phone, no network, ~20 ms)
// 2. Google ML Kit text recognition (Android app only, on the phone, works offline)
// 3. OCR.space through our backend (when there is one)
// 4. Tesseract (offline, in the page) as the last resort
// Each tries the guide-box crop first and then the whole frame, so a meter outside the box still reads.
import { CapacitorPluginMlKitTextRecognition as MlKit } from '@pantrist/capacitor-plugin-ml-kit-text-recognition';
import { decodeSevenSegment } from './sevenSegment';
import { extractFareFromText } from './meterText';
import { isNative } from './native';
import { IS_MOBILE_BUILD } from './platform';
import { DEMO_MODE } from './demoData';
import { ocrApi } from './api';

export interface MeterReading { value: number; engine: 'sevenseg' | 'mlkit' | 'cloud' | 'tesseract'; text: string }

// The guide box drawn over the camera (keep in sync with the scan screen)
export const GUIDE = { x: 0.1, y: 0.3, w: 0.8, h: 0.4 };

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

const sevenSeg = (c: HTMLCanvasElement): MeterReading | null => {
  const { data, width, height } = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
  const gray = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) gray[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000;
  const seg = decodeSevenSegment(gray, width, height);
  const value = seg ? extractFareFromText(seg.text) : null;
  return value != null ? { value, engine: 'sevenseg', text: seg!.text } : null;
};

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
    const { text } = await MlKit.detectText({ base64Image: c.toDataURL('image/jpeg', 0.9).split(',')[1] });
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
  const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  const full = canvasOf(img, img.naturalWidth, img.naturalHeight, undefined, scale);
  const box = canvasOf(full, w, h, GUIDE, 2);
  return sevenSeg(box) || sevenSeg(full) || (await mlkit(box)) || (await mlkit(full)) || (await cloud(box)) || (await tesseract(box));
}

/** One live camera frame → a quick reading (seven-segment, plus ML Kit every other frame on the phone). */
let frameNo = 0;
export async function readMeterFrame(video: HTMLVideoElement): Promise<MeterReading | null> {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  const box = canvasOf(video, w, h, GUIDE, Math.min(2, 1200 / (w * GUIDE.w)));
  return sevenSeg(box) || (++frameNo % 2 === 0 ? await mlkit(box) : null);
}

/** The current camera frame as a photo (for the shutter button). */
export const snapshot = (video: HTMLVideoElement) => canvasOf(video, video.videoWidth, video.videoHeight).toDataURL('image/jpeg', 0.92);
