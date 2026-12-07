const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { calculateFare, getVerdict } = require('../utils/fare');
const { startDb, stopDb, api, registerUser } = require('./helpers');

before(startDb);
after(stopDb);

// Mumbai time (IST) on a fixed day, so results do not depend on when or where tests run
const pad = (n) => String(n).padStart(2, '0');
const at = (h, m = 0) => new Date(`2026-01-15T${pad(h)}:${pad(m)}:00+05:30`);

test('base fare covers exactly 1.5 km', () => {
  assert.equal(calculateFare({ distance: 1.5 }).totalFare, 27);
  assert.equal(calculateFare({ distance: 0.4 }).totalFare, 27);
});

test('distance beyond 1.5 km is charged at ₹18.22/km and rounded up', () => {
  // 27 + 1.0 × 18.22 = 45.22 → 46
  assert.equal(calculateFare({ distance: 2.5 }).totalFare, 46);
});

test('waiting is ₹1 per full 80 seconds', () => {
  assert.equal(calculateFare({ distance: 1, waitingMinutes: 79 / 60 }).breakdown.waitingCharge, 0);
  assert.equal(calculateFare({ distance: 1, waitingMinutes: 80 / 60 }).breakdown.waitingCharge, 1);
  assert.equal(calculateFare({ distance: 1, waitingMinutes: 10 }).breakdown.waitingCharge, 7); // 600 s / 80 = 7.5
});

test('night surcharge applies from 00:00 up to but not including 05:00', () => {
  assert.equal(calculateFare({ distance: 1, departureTime: at(0, 0) }).isNightSurcharge, true);
  assert.equal(calculateFare({ distance: 1, departureTime: at(4, 59) }).isNightSurcharge, true);
  assert.equal(calculateFare({ distance: 1, departureTime: at(5, 0) }).isNightSurcharge, false);
  assert.equal(calculateFare({ distance: 1, departureTime: at(23, 59) }).isNightSurcharge, false);
  // 27 × 1.25 = 33.75 → 34
  assert.equal(calculateFare({ distance: 1, departureTime: at(1) }).totalFare, 34);
});

test('night is judged in Mumbai time, not the server time zone', () => {
  // 19:00 UTC is 00:30 IST (night); 23:30 UTC is 05:00 IST (day)
  assert.equal(calculateFare({ distance: 1, departureTime: new Date('2026-01-15T19:00:00Z') }).isNightSurcharge, true);
  assert.equal(calculateFare({ distance: 1, departureTime: new Date('2026-01-15T23:30:00Z') }).isNightSurcharge, false);
});

test('tolls are added after the night surcharge', () => {
  // (27 × 1.25) + 20 = 53.75 → 54
  const r = calculateFare({ distance: 1, departureTime: at(1), hasToll: true, tollAmount: 20 });
  assert.equal(r.breakdown.tollCharge, 20);
  assert.equal(r.totalFare, 54);
  assert.equal(calculateFare({ distance: 1, hasToll: false, tollAmount: 20 }).breakdown.tollCharge, 0);
});

test('fare range is ±10%', () => {
  const r = calculateFare({ distance: 1 });
  assert.equal(r.fareRangeMin, 24);
  assert.equal(r.fareRangeMax, 30);
});

test('verdict boundaries at 10%, 20% and 40%', () => {
  assert.equal(getVerdict(100, 80).verdict, 'fair'); // below estimate
  assert.equal(getVerdict(100, 110).verdict, 'fair');
  assert.equal(getVerdict(100, 110.5).verdict, 'slightly_high');
  assert.equal(getVerdict(100, 120).verdict, 'slightly_high');
  assert.equal(getVerdict(100, 121).verdict, 'suspicious');
  assert.equal(getVerdict(100, 140).verdict, 'suspicious');
  assert.equal(getVerdict(100, 141).verdict, 'likely_overcharged');
  assert.equal(getVerdict(100, 141).isOvercharged, true);
});

test('POST /api/fare/estimate is public and validates input', async () => {
  const ok = await api().post('/api/fare/estimate').send({
    pickup: { address: 'Bandra Station' }, dropoff: { address: 'Andheri East' }, distance: 2.5,
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.totalFare, 44);
  assert.equal(ok.body.data.estimateId, undefined); // not saved for guests

  const bad = await api().post('/api/fare/estimate').send({ pickup: { address: 'A' }, dropoff: { address: 'B' }, distance: 0 });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.code, 'VALIDATION_ERROR');
});

test('POST /api/fare/estimate saves the estimate for a logged-in user', async () => {
  const { token } = await registerUser();
  const res = await api().post('/api/fare/estimate').set('Authorization', `Bearer ${token}`)
    .send({ pickup: { address: 'A' }, dropoff: { address: 'B' }, distance: 3 });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.estimateId);
});

test('POST /api/fare/verify needs login and returns the verdict', async () => {
  const anon = await api().post('/api/fare/verify').send({ expectedFare: 100, actualFare: 150 });
  assert.equal(anon.status, 401);
  const { token } = await registerUser();
  const res = await api().post('/api/fare/verify').set('Authorization', `Bearer ${token}`).send({ expectedFare: 100, actualFare: 150 });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.verdict, 'likely_overcharged');
  assert.equal(res.body.data.differencePercent, 50);
});
