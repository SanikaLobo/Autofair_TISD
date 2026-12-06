// Copies the offline meter reader (Tesseract) files into public/ocr so the mobile app works without internet.
// Run by `npm run build:mobile`. The files come from node_modules and are not committed (public/ocr is git-ignored).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const out = 'public/ocr';
mkdirSync(out, { recursive: true });

const files = [
  // worker script that runs the reader off the main thread
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  // reading engine (WebAssembly, SIMD build: supported by every current Android WebView)
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
];
for (const [from, to] of files) copyFileSync(from, `${out}/${to}`);

// Compact English model (enough for meter digits), stored unzipped: the Android build unzips
// .gz assets on its own, so a .gz file would be missing from the app under its original name
const model = gunzipSync(readFileSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'));
writeFileSync(`${out}/eng.traineddata`, model);

console.log(`Copied the offline reader files to ${out}`);
