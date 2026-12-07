import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateFare, expectedFareFor, waitingChargeFor } from './fare.ts';

const input = { distance: 2.5, waitingMinutes: 0, hasToll: false, tollAmount: 0 };

test('waiting charge counts full 80-second units', () => {
  assert.equal(waitingChargeFor(0), 0);
  assert.equal(waitingChargeFor(79 / 60), 0);
  assert.equal(waitingChargeFor(80 / 60), 1);
  assert.equal(waitingChargeFor(10), 7);
});

test('expected fare uses the waiting time from the scan page when given', () => {
  const estimate = calculateFare(input).totalFare; // 46
  assert.equal(expectedFareFor(estimate, input, null), 46);
  // 45.22 + 7 = 52.22 → 53
  assert.equal(expectedFareFor(estimate, input, 10), 53);
  assert.equal(expectedFareFor(estimate, null, 10), 46); // no inputs saved: keep the estimate
  assert.equal(expectedFareFor(null, null, null), null);
});
