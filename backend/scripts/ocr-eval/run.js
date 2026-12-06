/**
 * Evaluates the AutoFair OCR pipeline (same steps as frontend/app/(user)/scan/page.tsx):
 *   ROI crop (14% / 28%, 72% x 45%) -> 2x upscale -> JPEG 0.9 -> OCR.space Engine 2 -> Tesseract.js fallback
 *   -> numeric parse (first valid number, decimal recovery >= 2100, range INR 21-5000).
 *
 * Usage: OCR_EVAL_DIR=/path OCR_SPACE_API_KEY=... node run.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const DIR = process.env.OCR_EVAL_DIR || path.join(__dirname, 'images');
const API_KEY = process.env.OCR_SPACE_API_KEY;
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
// Tesseract.js is installed in the frontend (pinned wasm-feature-detect), which is what the app uses at runtime
const { createWorker } = require(path.join(__dirname, '../../../frontend/node_modules/tesseract.js'));

const extract = (text) => {
  const m = (text || '').replace(/[^\d.]/g, ' ').trim().match(/\d+(\.\d+)?/g);
  if (!m) return null;
  for (const n of m) {
    let v = parseFloat(n);
    if (!n.includes('.') && v >= 2100) v /= 100;
    if (v >= 21 && v <= 5000) return v;
  }
  return null;
};

const roi = async (file) => {
  const im = sharp(file);
  const { width: w, height: h } = await im.metadata();
  const left = Math.floor(w * 0.14), top = Math.floor(h * 0.28), cw = Math.floor(w * 0.72), ch = Math.floor(h * 0.45);
  return im.extract({ left, top, width: cw, height: ch }).resize(cw * 2, ch * 2).jpeg({ quality: 90 }).toBuffer();
};

const cloud = async (buf) => {
  const fd = new FormData();
  fd.append('apikey', API_KEY);
  fd.append('base64Image', 'data:image/jpeg;base64,' + buf.toString('base64'));
  fd.append('OCREngine', '2');
  const r = await fetch('https://api.ocr.space/parse/image', { method: 'POST', body: fd });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  if (j.IsErroredOnProcessing) throw new Error(String(j.ErrorMessage));
  return j.ParsedResults?.[0]?.ParsedText || '';
};

(async () => {
  if (!API_KEY) { console.error('Set OCR_SPACE_API_KEY'); process.exit(1); }
  const worker = await createWorker('eng');
  await worker.setParameters({ tessedit_char_whitelist: '0123456789.', tessedit_pageseg_mode: '6' });
  const rows = [];
  for (const c of manifest) {
    const buf = await roi(c.file);
    let cloudVal = null, cloudErr = null, ms = 0;
    const t0 = Date.now();
    try { cloudVal = extract(await cloud(buf)); } catch (e) { cloudErr = e.message; }
    ms = Date.now() - t0;
    const { data } = await worker.recognize(buf);
    const tessVal = extract(data.text);
    // App behaviour: Tesseract is used only if the cloud call fails or returns no text
    const pipeline = cloudErr || cloudVal === null ? tessVal : cloudVal;
    rows.push({ ...c, file: path.basename(c.file), cloudVal, tessVal, pipeline, ms, cloudErr });
    process.stdout.write('.');
  }
  await worker.terminate();
  console.log('\n');

  const pct = (arr, f) => `${arr.filter(f).length}/${arr.length} (${Math.round((100 * arr.filter(f).length) / arr.length)}%)`;
  const conds = ['daylight', 'lowlight', 'flash'];
  console.log('condition | OCR.space only | Tesseract only | app pipeline (cloud, fallback)');
  for (const cond of conds) {
    const s = rows.filter((r) => r.condition === cond);
    console.log(`${cond.padEnd(9)} | ${pct(s, (r) => r.cloudVal === r.truth).padEnd(14)} | ${pct(s, (r) => r.tessVal === r.truth).padEnd(14)} | ${pct(s, (r) => r.pipeline === r.truth)}`);
  }
  console.log(`ALL       | ${pct(rows, (r) => r.cloudVal === r.truth).padEnd(14)} | ${pct(rows, (r) => r.tessVal === r.truth).padEnd(14)} | ${pct(rows, (r) => r.pipeline === r.truth)}`);
  const avg = Math.round(rows.reduce((a, r) => a + r.ms, 0) / rows.length);
  console.log(`avg cloud round trip: ${avg} ms`);
  fs.writeFileSync(path.join(DIR, 'results.json'), JSON.stringify(rows, null, 1));
})();
