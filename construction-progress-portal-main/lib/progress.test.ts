import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completionPercent, reorder, hexToRgbTriplet, readableTextTriplet, isHexColor } from './progress';

test('completionPercent weights phases', () => {
  assert.equal(completionPercent([]), 0);
  assert.equal(completionPercent([{ status: 'COMPLETED', weight: 1 }, { status: 'NOT_STARTED', weight: 1 }]), 50);
  assert.equal(completionPercent([{ status: 'COMPLETED', weight: 3 }, { status: 'IN_PROGRESS', weight: 1 }]), 88);
  assert.equal(completionPercent([{ status: 'COMPLETED', weight: 0 }]), 0);
});

test('reorder moves items and is safe out of range', () => {
  assert.deepEqual(reorder(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(reorder(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(reorder(['a', 'b'], 5, 0), ['a', 'b']);
});

test('color helpers', () => {
  assert.equal(isHexColor('#1e293b'), true);
  assert.equal(isHexColor('red'), false);
  assert.equal(hexToRgbTriplet('#ff0080'), '255 0 128');
  assert.equal(readableTextTriplet('#ffffff'), '15 23 42');
  assert.equal(readableTextTriplet('#000000'), '255 255 255');
});
