// Draws the app icon and splash source images in assets/ from the AutoFair logo
// (yellow "AF" tile, black border and offset shadow, on the app's cream background).
// Then `npx capacitor-assets generate --android` makes every Android size from them.
// Usage: node scripts/make-app-art.mjs
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const CREAM = '#F4EBD0'; // --color-background
const YELLOW = '#F59E0B'; // --color-primary
const FONT = 'Helvetica, Arial, sans-serif';

// The logo tile, `size` px wide, centred on (cx, cy)
const tile = (cx, cy, size) => {
  const shadow = size * 0.07;
  // Shift up-left by half the shadow so tile + shadow together look centred
  const x = cx - size / 2 - shadow / 2;
  const y = cy - size / 2 - shadow / 2;
  const border = size * 0.06;
  const r = size * 0.12;
  return `
    <rect x="${x + shadow}" y="${y + shadow}" width="${size}" height="${size}" rx="${r}" fill="#000"/>
    <rect x="${x + border / 2}" y="${y + border / 2}" width="${size - border}" height="${size - border}" rx="${r}"
          fill="${YELLOW}" stroke="#000" stroke-width="${border}"/>
    <text x="${x + size / 2}" y="${y + size * 0.65}" text-anchor="middle" font-family="${FONT}" font-weight="900"
          font-size="${size * 0.42}" fill="#000">AF</text>`;
};

const svg = (w, h, body, background = CREAM) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    ${background ? `<rect width="100%" height="100%" fill="${background}"/>` : ''}${body}
  </svg>`,
);

const images = {
  // Square icon for older Android versions and stores
  'icon-only.png': svg(1024, 1024, tile(512, 512, 600)),
  // Adaptive icon (Android 8+): Capacitor's ic_launcher.xml already shrinks this by 16.7% per side,
  // and the launcher crops to a circle; at this size tile + shadow still fit inside that circle
  'icon-foreground.png': svg(1024, 1024, tile(512, 512, 640), null),
  'icon-background.png': svg(1024, 1024, ''),
  // Splash screen: logo and name in the middle
  'splash.png': svg(2732, 2732, `${tile(1366, 1250, 520)}
    <text x="1366" y="1720" text-anchor="middle" font-family="${FONT}" font-weight="900"
          font-size="190" letter-spacing="4" fill="#000">AUTOFAIR</text>`),
};

mkdirSync('assets', { recursive: true });
for (const [name, image] of Object.entries(images)) {
  await sharp(image).png().toFile(`assets/${name}`);
}
console.log(`Wrote ${Object.keys(images).length} images to assets/`);
