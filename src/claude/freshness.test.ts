import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINUTE_MS } from '../utils/date-time';
import { checkNeedsRefresh } from './freshness';
import { makeFiveHour, makeSavedUsage, makeWeekly, NOW_MS } from './mocks';

test('numbers of the last minute with open windows are used as they are', () => {
  assert.equal(checkNeedsRefresh(makeSavedUsage(), NOW_MS), false);
  assert.equal(checkNeedsRefresh(makeSavedUsage({ windows: [] }), NOW_MS), false);
});

test('missing numbers, old numbers and numbers from the future need a refresh', () => {
  const old = makeSavedUsage({ fetchedAtMs: NOW_MS - MINUTE_MS - 1 });
  const fromFuture = makeSavedUsage({ fetchedAtMs: NOW_MS + MINUTE_MS });
  assert.equal(checkNeedsRefresh(null, NOW_MS), true);
  assert.equal(checkNeedsRefresh(old, NOW_MS), true);
  assert.equal(checkNeedsRefresh(fromFuture, NOW_MS), true);
});

test('a window that has reset needs a refresh, even when the numbers are new', () => {
  const windows = [makeWeekly(), makeFiveHour({ resetsAtMs: NOW_MS - 1 })];
  assert.equal(checkNeedsRefresh(makeSavedUsage({ windows }), NOW_MS), true);
});
