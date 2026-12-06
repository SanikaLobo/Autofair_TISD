import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractFareFromText } from './meterText.ts';

test('reads a clean fare', () => {
  assert.equal(extractFareFromText('138.00'), 138);
  assert.equal(extractFareFromText('138.5'), 138.5);
  assert.equal(extractFareFromText('Rs 245.50'), 245.5);
});

test('restores a missing decimal point', () => {
  assert.equal(extractFareFromText('13800'), 138);
  assert.equal(extractFareFromText('24550'), 245.5);
});

test('rejects the waiting/distance row (leading zero) and takes the fare row', () => {
  assert.equal(extractFareFromText('0138.00'), null);
  assert.equal(extractFareFromText('245.00\n0012.40'), 245);
  assert.equal(extractFareFromText('0012.40 245.00'), 245);
});

test('rejects decimals a meter never shows', () => {
  assert.equal(extractFareFromText('138.25'), null);
  assert.equal(extractFareFromText('13825'), null);
});

test('enforces the ₹21–₹5000 range', () => {
  assert.equal(extractFareFromText('20.00'), null);
  assert.equal(extractFareFromText('21.00'), 21);
  assert.equal(extractFareFromText('5000.00'), 5000);
  assert.equal(extractFareFromText('5000.50'), null);
});

test('ignores short bare numbers and empty text', () => {
  assert.equal(extractFareFromText('999'), null);
  assert.equal(extractFareFromText(''), null);
  assert.equal(extractFareFromText('no digits'), null);
});
