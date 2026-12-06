// Picks the fare out of text read from an auto-rickshaw meter (by the on-device reader, OCR.space or Tesseract).
//
// Meters show whole rupees with two decimals ("138.00"), which OCR often reads as "13800" or "138.00".
// A token only counts as the fare if it looks like that:
//   - no leading zero (that is the waiting-time or distance row, e.g. "0138.00" or "02.4")
//   - decimals .00 or .50 (a missing decimal point is restored: "13800" → 138.00)
//   - value within the realistic Mumbai auto fare range, ₹21 to ₹5000
// Short bare numbers and garbled digits are ignored instead of being guessed.

export const MIN_FARE = 21;
export const MAX_FARE = 5000;

export const extractFareFromText = (text: string): number | null => {
  const matches = text.replace(/[^\d.]/g, ' ').trim().match(/\d+(\.\d+)?/g);
  if (!matches) return null;

  // OCR reads top to bottom and the fare is the top row: return the first token that qualifies
  for (const n of matches) {
    if (/^0\d/.test(n)) continue;
    let num: number;
    if (n.includes('.')) {
      const decimals = n.split('.')[1];
      if (!/^(0|00|5|50)$/.test(decimals)) continue;
      num = parseFloat(n);
    } else if (n.length >= 4) {
      const decimals = n.slice(-2);
      if (decimals !== '00' && decimals !== '50') continue;
      num = parseFloat(n) / 100;
    } else {
      continue;
    }
    if (num >= MIN_FARE && num <= MAX_FARE) return num;
  }

  return null;
};
