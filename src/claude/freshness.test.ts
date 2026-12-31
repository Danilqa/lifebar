import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINUTE_MS } from '../utils/date-time';
import { checkNeedsRefresh } from './freshness';
import { makeUsage, NOW_MS } from './mocks';

test('numbers of the last minute with open windows are used as they are', () => {
  assert.equal(checkNeedsRefresh(makeUsage(), NOW_MS), false);
  assert.equal(checkNeedsRefresh(makeUsage({ weekly: null, fiveHour: null }), NOW_MS), false);
});

test('missing numbers, old numbers and numbers from the future need a refresh', () => {
  assert.equal(checkNeedsRefresh(null, NOW_MS), true);
  assert.equal(checkNeedsRefresh(makeUsage({ fetchedAtMs: NOW_MS - MINUTE_MS - 1 }), NOW_MS), true);
  assert.equal(checkNeedsRefresh(makeUsage({ fetchedAtMs: NOW_MS + MINUTE_MS }), NOW_MS), true);
});

test('a window that has reset needs a refresh, even when the numbers are new', () => {
  const fiveHour = { usedPercent: 77, resetsAtMs: NOW_MS - 1 };
  assert.equal(checkNeedsRefresh(makeUsage({ fiveHour }), NOW_MS), true);
});
