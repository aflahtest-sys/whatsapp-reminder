import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sniffMime, fitWithin, kindOf } from './media-rules';

const pad = (b: number[]) => Buffer.concat([Buffer.from(b), Buffer.alloc(16)]);

test('sniffMime detects real formats and rejects others', () => {
  assert.equal(sniffMime(pad([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(sniffMime(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  assert.equal(sniffMime(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')])), 'image/webp');
  assert.equal(sniffMime(Buffer.concat([Buffer.alloc(4), Buffer.from('ftypisom'), Buffer.alloc(8)])), 'video/mp4');
  assert.equal(sniffMime(Buffer.concat([Buffer.alloc(4), Buffer.from('ftypqt  '), Buffer.alloc(8)])), 'video/quicktime');
  assert.equal(sniffMime(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(sniffMime(Buffer.from('<html><script>alert(1)</script></html>')), null);
});

test('fitWithin scales down only', () => {
  assert.deepEqual(fitWithin(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(800, 600, 1600), { width: 800, height: 600 });
  assert.deepEqual(fitWithin(3000, 4000, 1600), { width: 1200, height: 1600 });
});

test('kindOf', () => { assert.equal(kindOf('video/mp4'), 'VIDEO'); assert.equal(kindOf('image/png'), 'IMAGE'); });
