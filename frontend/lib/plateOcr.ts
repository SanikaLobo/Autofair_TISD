// Reads a number plate from a photo, offline (same Tesseract files as the meter scanner).
import { IS_MOBILE_BUILD } from './platform';
import { plateFromText } from './plate';

let worker: Promise<any> | null = null;

/** Returns the plate in the photo (a data URL), or null. */
export async function readPlate(image: string): Promise<string | null> {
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
  try {
    const { data } = await (await worker).recognize(image);
    return plateFromText(data.text || '');
  } catch {
    worker = null;
    return null;
  }
}
