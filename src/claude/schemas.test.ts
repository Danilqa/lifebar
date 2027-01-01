import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAY_MS, HOUR_MS } from '../utils/date-time';
import { parseSavedUsage } from './schemas';

const RESET = '2027-01-01T00:50:00+00:00';
const makeCached = (utilization: unknown, fetchedAtMs: unknown = 1000) => ({
  cachedUsageUtilization: { fetchedAtMs, utilization },
});

test('both windows are read', () => {
  const state = makeCached({
    five_hour: { utilization: 16, resets_at: RESET },
    seven_day: { utilization: 31.5, resets_at: RESET },
  });
  assert.deepEqual(parseSavedUsage(state), {
    fetchedAtMs: 1000,
    windows: [
      { lengthMs: 7 * DAY_MS, usedPercent: 31.5, resetsAtMs: Date.parse(RESET) },
      { lengthMs: 5 * HOUR_MS, usedPercent: 16, resetsAtMs: Date.parse(RESET) },
    ],
  });
});

test('a null, missing or unreadable window is left out', () => {
  const nothing = { fetchedAtMs: 1000, windows: [] };
  assert.deepEqual(parseSavedUsage(makeCached({ five_hour: null, seven_day: null })), nothing);
  assert.deepEqual(parseSavedUsage(makeCached({})), nothing);
  assert.deepEqual(parseSavedUsage(makeCached(null)), nothing);
  assert.deepEqual(
    parseSavedUsage(makeCached({ five_hour: 5, seven_day: { utilization: '5' } })),
    nothing,
  );
});

test('a window without a reset time keeps its number, one with an unreadable time does not', () => {
  const usage = parseSavedUsage(
    makeCached({
      five_hour: { utilization: 0, resets_at: null },
      seven_day: { utilization: 31, resets_at: 'soon' },
    }),
  );
  assert.deepEqual(usage?.windows, [{ lengthMs: 5 * HOUR_MS, usedPercent: 0, resetsAtMs: null }]);
});

test('a state without the usage field gives null', () => {
  for (const state of [null, 5, [], {}, { cachedUsageUtilization: null }, makeCached({}, 'now')]) {
    assert.equal(parseSavedUsage(state), null);
  }
});
