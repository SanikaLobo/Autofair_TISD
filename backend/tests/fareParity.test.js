// The app computes fares on the phone (frontend/lib/fare.ts) and the server recomputes them
// (backend/utils/fare.js). This test runs both on the same inputs and requires identical results.
// Node 22.18+ can import the TypeScript file directly (type stripping).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const server = require('../utils/fare');

const loadClient = () => import(path.join(__dirname, '../../frontend/lib/fare.ts'));

const distances = [0.3, 1.5, 1.51, 2.5, 7.25, 19.9, 42];
const waits = [0, 79 / 60, 80 / 60, 3, 12.5];
const times = [undefined, new Date('2026-01-15T00:00:00+05:30'), new Date('2026-01-15T04:59:00+05:30'), new Date('2026-01-15T05:00:00+05:30'), new Date('2026-01-14T19:00:00Z')];
const tolls = [[false, 0], [true, 0], [true, 35]];

test('frontend and backend fare engines agree', async () => {
  const client = await loadClient();
  let cases = 0;
  for (const distance of distances) for (const waitingMinutes of waits) for (const departureTime of times) for (const [hasToll, tollAmount] of tolls) {
    const input = { distance, waitingMinutes, departureTime, hasToll, tollAmount };
    const a = client.calculateFare(input);
    const b = server.calculateFare(input);
    assert.deepEqual(a.breakdown, b.breakdown, JSON.stringify(input));
    assert.equal(a.totalFare, b.totalFare);
    assert.equal(a.fareRangeMin, b.fareRangeMin);
    assert.equal(a.fareRangeMax, b.fareRangeMax);
    assert.equal(a.isNightSurcharge, b.isNightSurcharge);
    cases += 1;
  }
  assert.equal(cases, distances.length * waits.length * times.length * tolls.length);
});

test('frontend and backend verdicts agree', async () => {
  const client = await loadClient();
  for (const expected of [26, 100, 187]) for (const pct of [-30, 0, 10, 10.4, 20, 25, 40, 40.1, 90]) {
    const actual = Math.round(expected * (1 + pct / 100) * 100) / 100;
    const a = client.getVerdict(expected, actual);
    const b = server.getVerdict(expected, actual);
    for (const k of ['verdict', 'difference', 'differencePercent', 'isOvercharged']) assert.equal(a[k], b[k], `${k} ${expected}/${actual}`);
  }
});
