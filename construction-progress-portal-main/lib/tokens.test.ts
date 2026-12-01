import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newToken, hashToken, daysFromNow } from './tokens';
import { rateLimit, resetRateLimits } from './ratelimit';

test('tokens are unique, long and hashed deterministically', () => {
  const a = newToken(), b = newToken();
  assert.notEqual(a, b);
  assert.ok(a.length >= 43);
  assert.equal(hashToken(a), hashToken(a));
  assert.notEqual(hashToken(a), hashToken(b));
  assert.ok(!hashToken(a).includes(a));
  assert.ok(daysFromNow(1).getTime() > Date.now());
});

test('rate limiter blocks after max and is per key', () => {
  resetRateLimits();
  assert.equal(rateLimit('k', 2, 1000), true);
  assert.equal(rateLimit('k', 2, 1000), true);
  assert.equal(rateLimit('k', 2, 1000), false);
  assert.equal(rateLimit('other', 2, 1000), true);
});
