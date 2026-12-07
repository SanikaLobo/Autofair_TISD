// Reads a number plate from a photo: Google ML Kit on the phone (offline, much better on plates),
// Tesseract in the page as the fallback.
import { CapacitorPluginMlKitTextRecognition as MlKit } from '@pantrist/capacitor-plugin-ml-kit-text-recognition';
import { IS_MOBILE_BUILD } from './platform';
import { plateFromText } from './plate';
import { isNative } from './native';

let worker: Promise<any> | null = null;

const tesseract = async (image: string) => {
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

/** Returns the plate in the photo (a data URL), or null. */
export async function readPlate(image: string): Promise<string | null> {
  if (isNative()) {
    try {
      const { text } = await MlKit.detectText({ base64Image: image.split(',')[1] });
      const plate = plateFromText(text);
      if (plate) return plate;
    } catch {}
  }
  return tesseract(image);
}
