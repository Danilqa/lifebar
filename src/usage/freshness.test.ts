import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINUTE_MS } from '../utils/date-time';
import { checkIsOld } from './freshness';
import { makeUsage, NOW_MS } from './mocks';

const checkIsOldAfterMinute = (fetchedAtMs: number) =>
  checkIsOld(makeUsage({ fetchedAtMs }), NOW_MS, MINUTE_MS);

test('numbers are old once they are over the given age', () => {
  assert.equal(checkIsOldAfterMinute(NOW_MS), false);
  assert.equal(checkIsOldAfterMinute(NOW_MS - MINUTE_MS), false);
  assert.equal(checkIsOldAfterMinute(NOW_MS - MINUTE_MS - 1), true);
});

test('missing numbers and numbers from the future count as old', () => {
  assert.equal(checkIsOld(null, NOW_MS, MINUTE_MS), true);
  assert.equal(checkIsOldAfterMinute(NOW_MS + 1), true);
});
