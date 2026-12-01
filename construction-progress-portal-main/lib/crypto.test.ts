import { test } from 'node:test';
import assert from 'node:assert/strict';

import { encryptToken, decryptToken } from './crypto';

process.env.SESSION_SECRET = 'test-secret-test-secret-test-secret-123'; // read lazily by crypto.ts

test('token round-trips and is not stored in clear', () => {
  const t = 'abc_DEF-123';
  const enc = encryptToken(t);
  assert.ok(!enc.includes(t));
  assert.equal(decryptToken(enc), t);
  assert.notEqual(encryptToken(t), enc); // random IV
});

test('tampering, wrong key, or empty input returns null', () => {
  const enc = encryptToken('hello');
  assert.equal(decryptToken(enc.slice(0, -3) + 'AAA'), null);
  assert.equal(decryptToken(null), null);
  assert.equal(decryptToken('garbage'), null);
  process.env.LINK_ENC_KEY = 'a-totally-different-key-a-totally-different-key';
  assert.equal(decryptToken(enc), null);
  delete process.env.LINK_ENC_KEY;
});
