import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';
import { makeUsage, NOW_MS } from './mocks';
import type { Usage } from './types';
import { formatUsageLine } from './usage-line';

const plain: Paint = (_colour, text) => text;
const format = (usage: Usage | null) => formatUsageLine(usage, NOW_MS, plain);

test('new numbers are shown without an age', () => {
  assert.equal(format(makeUsage()), 'Claude: weekly 86% used, 5-hour 77% used');
});

test('only the values are coloured', () => {
  assert.equal(
    formatUsageLine(makeUsage(), NOW_MS, (colour, text) => `<${colour}>${text}</>`),
    'Claude: weekly <red>86%</> used, 5-hour <yellow>77%</> used',
  );
});

test('old numbers are shown with their age', () => {
  assert.equal(
    format(makeUsage({ fetchedAtMs: NOW_MS - 125 * MINUTE_MS })),
    'Claude: weekly 86% used, 5-hour 77% used (2 hours ago)',
  );
});

test('numbers from the future, saved before the clock was set back, do not pass for new', () => {
  assert.equal(
    format(makeUsage({ fetchedAtMs: NOW_MS + MINUTE_MS })),
    'Claude: weekly 86% used, 5-hour 77% used (age unknown)',
  );
});

test('a window that is missing or has reset is left out', () => {
  const hasReset = { usedPercent: 77, resetsAtMs: NOW_MS };
  assert.equal(format(makeUsage({ weekly: null })), 'Claude: 5-hour 77% used');
  assert.equal(format(makeUsage({ fiveHour: hasReset })), 'Claude: weekly 86% used');
});

test('with no number to show, the line says so', () => {
  assert.equal(format(null), 'Claude: usage unavailable');
  assert.equal(format(makeUsage({ weekly: null, fiveHour: null })), 'Claude: usage unavailable');
});
