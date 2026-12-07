import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plateFromText, plateFromLines, prettyPlate, normalizePlate } from './plate.ts';

test('finds a plate in messy OCR text and fixes look-alike characters', () => {
  assert.equal(plateFromText('IND\nMH 02 AB 1234\n'), 'MH02AB1234');
  assert.equal(plateFromText('MH O2 A8 I234'), 'MH02AB1234');
  assert.equal(plateFromText('MH 47 Z 9087'), 'MH47Z9087');
  assert.equal(plateFromText('no plate here'), null);
});

test('formats plates for display', () => {
  assert.equal(prettyPlate(normalizePlate('mh-02-ab-1234')), 'MH 02 AB 1234');
});

test('reads two-line plates in either order', () => {
  assert.equal(plateFromLines(['AB 1234', 'MH 02']), 'MH02AB1234');
  assert.equal(plateFromLines(['IND', 'MH 47', 'Z 9087']), 'MH47Z9087');
  assert.equal(plateFromLines(['hello', 'world']), null);
});

test('a small sticker number above the plate does not beat the plate', () => {
  assert.equal(plateFromLines(['MH.2.2018.16042', 'MH-02-EQ', '0956']), 'MH02EQ0956');
  assert.equal(plateFromLines(['HAREK KADAM PAR TERA SAI', 'MH-02-EF', '0561', 'Compact']), 'MH02EF0561');
  assert.equal(plateFromLines(['MH·47·X1061']), 'MH47X1061');
});
