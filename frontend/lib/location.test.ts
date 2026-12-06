import { test } from 'node:test';
import assert from 'node:assert/strict';

// Node has no browser storage: a small in-memory stand-in
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
  },
});

const { distanceKm, formatDistance, recentPlaces, rememberPlace, lastKnownFix } = await import('./location.ts');

test('distance: Bandra station to Andheri station is about 7 km in a straight line', () => {
  const d = distanceKm([19.0544, 72.8406], [19.1197, 72.8464]);
  assert.ok(d > 7 && d < 7.5, `got ${d}`);
});

test('distance labels: metres under 1 km, one decimal above', () => {
  assert.equal(formatDistance(0.004), '4 m');
  assert.equal(formatDistance(0.999), '999 m');
  assert.equal(formatDistance(7.34), '7.3 km');
});

test('recent places: newest first, no duplicates, at most 5', () => {
  store.clear();
  const place = (n: number) => ({ name: `P${n}`, display_name: `P${n}`, lat: `19.0${n}`, lon: '72.8' });
  for (let n = 1; n <= 6; n++) rememberPlace(place(n));
  rememberPlace(place(3)); // picked again: moves to the top
  assert.deepEqual(recentPlaces().map((p) => p.name), ['P3', 'P6', 'P5', 'P4', 'P2']);
});

test('last position: shown when fresh, ignored when older than 30 minutes or broken', () => {
  store.clear();
  assert.equal(lastKnownFix(), null);
  store.set('autofair-last-position', JSON.stringify({ position: [19.05, 72.84], accuracy: 20, at: Date.now() - 60_000 }));
  assert.deepEqual(lastKnownFix(), { position: [19.05, 72.84], accuracy: 20 });
  store.set('autofair-last-position', JSON.stringify({ position: [19.05, 72.84], accuracy: 20, at: Date.now() - 31 * 60_000 }));
  assert.equal(lastKnownFix(), null);
  store.set('autofair-last-position', '{broken');
  assert.equal(lastKnownFix(), null);
});
