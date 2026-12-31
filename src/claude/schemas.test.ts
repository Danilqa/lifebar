import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseUsage } from './schemas';

const RESET = '2027-01-01T00:50:00+00:00';
const makeCached = (utilization: unknown, fetchedAtMs: unknown = 1000) => ({
  cachedUsageUtilization: { fetchedAtMs, utilization },
});

test('both windows are read', () => {
  const state = makeCached({
    five_hour: { utilization: 16, resets_at: RESET },
    seven_day: { utilization: 31.5, resets_at: RESET },
  });
  assert.deepEqual(parseUsage(state), {
    fetchedAtMs: 1000,
    weekly: { usedPercent: 31.5, resetsAtMs: Date.parse(RESET) },
    fiveHour: { usedPercent: 16, resetsAtMs: Date.parse(RESET) },
  });
});

test('a null, missing or unreadable window is null', () => {
  const nothing = { fetchedAtMs: 1000, weekly: null, fiveHour: null };
  assert.deepEqual(parseUsage(makeCached({ five_hour: null, seven_day: null })), nothing);
  assert.deepEqual(parseUsage(makeCached({})), nothing);
  assert.deepEqual(parseUsage(makeCached(null)), nothing);
  assert.deepEqual(
    parseUsage(makeCached({ five_hour: 5, seven_day: { utilization: '5' } })),
    nothing,
  );
});

test('a window without a reset time keeps its number, one with an unreadable time does not', () => {
  const usage = parseUsage(
    makeCached({
      five_hour: { utilization: 0, resets_at: null },
      seven_day: { utilization: 31, resets_at: 'soon' },
    }),
  );
  assert.deepEqual(usage?.fiveHour, { usedPercent: 0, resetsAtMs: null });
  assert.equal(usage.weekly, null);
});

test('a state without the usage field gives null', () => {
  for (const state of [null, 5, [], {}, { cachedUsageUtilization: null }, makeCached({}, 'now')]) {
    assert.equal(parseUsage(state), null);
  }
});
