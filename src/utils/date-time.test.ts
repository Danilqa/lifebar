import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAge, MINUTE_MS } from './date-time';

test('an age is told in the largest whole unit', () => {
  assert.equal(formatAge(MINUTE_MS), '1 minute ago');
  assert.equal(formatAge(59.9 * MINUTE_MS), '59 minutes ago');
  assert.equal(formatAge(150 * MINUTE_MS), '2 hours ago');
  assert.equal(formatAge(50 * 60 * MINUTE_MS), '2 days ago');
});
