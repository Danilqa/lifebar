import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../utils/date-time';
import type { UsageWindow } from './types';
import { formatUsageLine } from './usage-line';

const NOW_MS = Date.parse('2026-12-31T22:00:00Z');
const plain: Paint = (_colour, text) => text;

const makeWindow = (lengthMs: number, usedPercent: number, resetsAtMs: number | null = null) => ({
  lengthMs,
  usedPercent,
  resetsAtMs,
});

const format = (windows: UsageWindow[], paint = plain) =>
  formatUsageLine({ tool: 'Codex', windows, nowMs: NOW_MS, paint });

test('the longest window comes first', () => {
  assert.equal(
    format([makeWindow(5 * HOUR_MS, 41), makeWindow(7 * DAY_MS, 12)]),
    'Codex: weekly 12% used, 5-hour 41% used',
  );
});

test('a window is named by its length', () => {
  const getLabel = (lengthMs: number) => format([makeWindow(lengthMs, 5)]).split(' ')[1];
  assert.equal(getLabel(7 * DAY_MS), 'weekly');
  assert.equal(getLabel(30 * DAY_MS), '30-day');
  assert.equal(getLabel(DAY_MS), '1-day');
  assert.equal(getLabel(36 * HOUR_MS), '36-hour');
  assert.equal(getLabel(90 * MINUTE_MS), '90-minute');
});

test('only the values are coloured', () => {
  assert.equal(
    format(
      [makeWindow(7 * DAY_MS, 86), makeWindow(5 * HOUR_MS, 76.6)],
      (colour, text) => `<${colour}>${text}</>`,
    ),
    'Codex: weekly <red>86%</> used, 5-hour <yellow>77%</> used',
  );
});

test('a window that has reset is left out', () => {
  const weekly = makeWindow(7 * DAY_MS, 12, NOW_MS + 1);
  const hasReset = makeWindow(5 * HOUR_MS, 41, NOW_MS);
  assert.equal(format([weekly, hasReset]), 'Codex: weekly 12% used');
  assert.equal(format([hasReset]), 'Codex: usage unavailable');
});

test('with no window the line says so', () => {
  assert.equal(format([]), 'Codex: usage unavailable');
});
