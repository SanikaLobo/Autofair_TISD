/**
 * Generates 30 synthetic meter-display images (10 fares x 3 lighting conditions) for engineering tests.
 * NOTE: synthetic images are NOT real meter photographs; results must not be reported as real-world accuracy.
 *
 * Usage: OCR_EVAL_DIR=/path node generate.js
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const OUT = process.env.OCR_EVAL_DIR || path.join(__dirname, 'images');
fs.mkdirSync(OUT, { recursive: true });

// Seeded RNG so the dataset is reproducible
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const between = (a, b) => a + (b - a) * rnd();

const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };
const digit = (ch, x, y, w, h, t, on, off) => {
  const s = {
    a: [x + t, y, w - 2 * t, t], b: [x + w - t, y + t, t, h / 2 - t], c: [x + w - t, y + h / 2, t, h / 2 - t],
    d: [x + t, y + h - t, w - 2 * t, t], e: [x, y + h / 2, t, h / 2 - t], f: [x, y + t, t, h / 2 - t], g: [x + t, y + h / 2 - t / 2, w - 2 * t, t],
  };
  return Object.entries(s).map(([k, r]) =>
    `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="3" fill="${(SEG[ch] || '').includes(k) ? on : off}"/>`).join('');
};

const THEMES = [
  { name: 'red', on: '#ff2a1a', off: '#2a0a08', bg: '#120404', bezel: '#222' },
  { name: 'green', on: '#3dff6a', off: '#0f2a14', bg: '#07140a', bezel: '#1b1b1b' },
  { name: 'amber', on: '#ffb000', off: '#2a1c00', bg: '#100a00', bezel: '#222' },
  { name: 'lcd', on: '#222', off: '#a9b79a', bg: '#b5c4a6', bezel: '#444' },
];
const FARES = ['43.00', '67.00', '78.00', '95.00', '121.00', '138.00', '184.00', '212.00', '256.00', '305.00'];

const render = async (text, theme, cond, secondRow) => {
  const W = 900, H = 600;
  // Keep the whole fare inside the central crop the app analyses (72% of the frame width)
  const sc = Math.min(1, 540 / (text.replace('.', '').length * 124 + 34));
  const dw = 90 * sc, dh = 150, t = 16 * Math.max(0.7, sc), gap = 34 * sc;
  let x = (W - text.replace('.', '').length * (dw + gap)) / 2 + gap / 2, y = 215, body = '';
  for (const ch of text) {
    if (ch === '.') { body += `<circle cx="${x - gap + 14}" cy="${y + dh - 6}" r="9" fill="${theme.on}"/>`; continue; }
    body += digit(ch, x, y, dw, dh, t, theme.on, theme.off); x += dw + gap;
  }
  let x2 = 300; // distance / waiting row below the fare, as on many meters
  for (const ch of secondRow) {
    if (ch === '.') { body += `<circle cx="${x2 + 6}" cy="${410 + 58}" r="5" fill="${theme.on}" opacity=".7"/>`; x2 += 20; continue; }
    body += digit(ch, x2, 410, 34, 60, 7, theme.on, theme.off); x2 += 50;
  }
  const glare = cond === 'flash'
    ? `<radialGradient id="g" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect width="${W}" height="${H}" fill="url(#g)"/>`
    : (rnd() < 0.3 ? `<ellipse cx="640" cy="170" rx="170" ry="50" fill="white" opacity=".35" transform="rotate(-20 640 170)"/>` : '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${theme.bezel}"/><rect x="60" y="30" width="${W - 120}" height="${H - 60}" rx="24" fill="${theme.bg}"/>${body}${glare}</svg>`;
  const rot = between(-6, 6);
  const brightness = cond === 'daylight' ? between(0.95, 1.05) : cond === 'lowlight' ? between(0.4, 0.55) : between(1.0, 1.15);
  const blur = cond === 'lowlight' ? between(0.8, 1.4) : between(0.3, 0.9);
  const q = cond === 'lowlight' ? Math.round(between(45, 70)) : Math.round(between(75, 92));
  return sharp(Buffer.from(svg)).rotate(rot, { background: theme.bezel }).blur(blur).modulate({ brightness }).jpeg({ quality: q }).toBuffer();
};

(async () => {
  const manifest = [];
  for (const cond of ['daylight', 'lowlight', 'flash']) {
    for (let i = 0; i < FARES.length; i++) {
      const theme = THEMES[i % THEMES.length];
      const secondRow = (between(1, 18)).toFixed(1);
      const buf = await render(FARES[i], theme, cond, secondRow);
      const file = path.join(OUT, `${cond}_${String(i + 1).padStart(2, '0')}_${theme.name}.jpg`);
      fs.writeFileSync(file, buf);
      manifest.push({ file, condition: cond, theme: theme.name, truth: parseFloat(FARES[i]) });
    }
  }
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`Generated ${manifest.length} images in ${OUT}`);
})();
