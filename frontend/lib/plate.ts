// Number plates: one spelling ("MH02AB1234"), a readable form ("MH 02 AB 1234") and finding one in OCR text.

export const normalizePlate = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isPlate = (p: string) => /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/.test(p);
export const prettyPlate = (p: string) => {
  const m = /^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/.exec(p);
  return m ? m.slice(1).filter(Boolean).join(' ') : p;
};

// OCR mixes up letters and digits that look alike; fix them by position in the plate pattern
const toDigit: Record<string, string> = { O: '0', D: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', B: '8', G: '6' };
const toLetter: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '8': 'B', '6': 'G' };

// Indian state and union-territory codes, so random text that happens to fit the pattern isn't taken as a plate
const STATES = new Set('AN AP AR AS BR CG CH DD DL DN GA GJ HP HR JH JK KA KL LA LD MH ML MN MP MZ NL OD OR PB PY RJ SK TN TR TS UK UP WB'.split(' '));

/** Finds a plate like MH 02 AB 1234 in OCR text, or null. */
export const plateFromText = (text: string, maxSwaps = 3): string | null => {
  const flat = normalizePlate(text);
  for (let i = 0; i + 9 <= flat.length; i++) {
    for (const len of [10, 11, 9]) {
      const c = flat.slice(i, i + len).split('');
      if (c.length < len) continue;
      // state (2 letters) + district (2 digits) + series (len-8 letters) + number (4 digits)
      let swaps = 0;
      const fixed = c.map((ch, k) => {
        const digit = (k >= 2 && k < 4) || k >= len - 4;
        const to = digit ? toDigit[ch] : toLetter[ch];
        if (to) swaps++;
        return to || ch;
      }).join('');
      // A real plate needs at most a couple of look-alike fixes; more means it was just random text
      if (swaps <= maxSwaps && /^[A-Z]{2}\d{2}[A-Z]{1,3}\d{4}$/.test(fixed) && STATES.has(fixed.slice(0, 2))) return fixed;
    }
  }
  return null;
};

/**
 * OCR returns the lines of text it found. The plate outside an auto is one line ("MH 02 AB 1234");
 * the one inside is often two lines ("MH 02" over "AB 1234"), and the lines can come back in either order.
 */
export const plateFromLines = (lines: string[]): string | null => {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  // exact readings first (no look-alike fixes), so a small sticker number can't beat the real plate
  for (const swaps of [0, 1, 3]) {
    for (const l of clean) { const p = plateFromText(l, swaps); if (p) return p; }
    for (let i = 0; i < clean.length; i++) {
      for (let j = 0; j < clean.length; j++) {
        if (i === j) continue;
        const p = plateFromText(`${clean[i]} ${clean[j]}`, swaps);
        if (p) return p;
      }
    }
    const all = plateFromText(clean.join(' '), swaps);
    if (all) return all;
  }
  return null;
};
