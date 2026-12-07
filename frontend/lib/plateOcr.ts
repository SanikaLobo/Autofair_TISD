// Reads a number plate: Google ML Kit on the phone (bundled model, ~0.2 s, offline),
// Tesseract in the browser as the fallback.
import { AutoFairNative } from './autofairNative';
import { IS_MOBILE_BUILD } from './platform';
import { plateFromLines, plateFromText } from './plate';
import { isNative } from './native';
import { zoomed } from './meterOcr';

export const PLATE_GUIDE = { x: 0.1, y: 0.3, w: 0.8, h: 0.34 };

let worker: Promise<any> | null = null;
const tesseract = async (image: string | HTMLCanvasElement) => {
  if (!worker) {
    worker = (async () => {
      const { createWorker } = await import('tesseract.js');
      const local = `${window.location.origin}/ocr`;
      const w = IS_MOBILE_BUILD
        ? await createWorker('eng', 1, { workerPath: `${local}/worker.min.js`, corePath: `${local}/tesseract-core-simd-lstm.wasm.js`, langPath: local, gzip: false, workerBlobURL: false })
        : await createWorker('eng');
      await w.setParameters({ tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ' });
      return w;
    })();
  }
  try { return plateFromText((await (await worker).recognize(image)).data.text || ''); }
  catch { worker = null; return null; }
};

const native = async (jpegDataUrl: string, rotation = 0) => {
  try {
    const r = await AutoFairNative.readText({ image: jpegDataUrl.split(',')[1], rotation });
    return plateFromLines(r.lines?.length ? r.lines : r.text.split('\n'));
  } catch { return null; }
};

/** A photo (data URL) → the plate, or null. */
export async function readPlate(image: string): Promise<string | null> {
  if (isNative()) {
    for (const rot of [0, 90, 270]) {
      const p = await native(image, rot);
      if (p) return p;
    }
    return null;
  }
  return tesseract(image);
}

let frameNo = 0;
/** One live camera frame (the guide box) → the plate, or null. */
export async function readPlateFrame(video: HTMLVideoElement, zoom = 1): Promise<string | null> {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  const g = zoomed(PLATE_GUIDE, zoom);
  const c = document.createElement('canvas');
  const sw = w * g.w, sh = h * g.h, scale = Math.min(2, 1000 / sw);
  c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
  c.getContext('2d')!.drawImage(video, w * g.x, h * g.y, sw, sh, 0, 0, c.width, c.height);
  // Phone: straight first; every few frames also try it turned sideways
  if (isNative()) {
    const rot = [0, 0, 90, 0, 0, 270][frameNo++ % 6];
    return native(c.toDataURL('image/jpeg', 0.85), rot);
  }
  return frameNo++ % 4 === 0 ? tesseract(c) : null; // the browser fallback is slow: try every 4th frame
}
