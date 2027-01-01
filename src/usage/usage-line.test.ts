import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../utils/date-time';
import { makeUsage, NOW_MS } from './mocks';
import type { Usage, UsageWindow } from './types';
import { formatUsageLine } from './usage-line';

const plain: Paint = (_colour, text) => text;

const makeWindow = (lengthMs: number, usedPercent: number, resetsAtMs: number | null = null) => ({
  lengthMs,
  usedPercent,
  resetsAtMs,
});

const showAgeAfterMs = MINUTE_MS;

const format = (windows: UsageWindow[], paint = plain) => {
  const usage = { fetchedAtMs: NOW_MS, windows };
  return formatUsageLine({ tool: 'Codex', usage, showAgeAfterMs, nowMs: NOW_MS, paint });
};

const formatFrom = (fetchedAtMs: number) => {
  const usage = makeUsage({ fetchedAtMs });
  return formatUsageLine({ tool: 'Claude', usage, showAgeAfterMs, nowMs: NOW_MS, paint: plain });
};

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

test('new numbers are shown without an age, old ones with it', () => {
  const line = 'Claude: weekly 86% used, 5-hour 77% used';
  assert.equal(formatFrom(NOW_MS - MINUTE_MS), line);
  assert.equal(formatFrom(NOW_MS - 125 * MINUTE_MS), `${line} (2 hours ago)`);
});

test('numbers from the future, saved before the clock was set back, do not pass for new', () => {
  assert.match(formatFrom(NOW_MS + MINUTE_MS), / \(age unknown\)$/);
});

test('with no number to show, the line says so, or that they are on their way', () => {
  const formatEmpty = (usage: Usage | null, isChecking: boolean) =>
    formatUsageLine({
      tool: 'Claude',
      usage,
      showAgeAfterMs,
      isChecking,
      nowMs: NOW_MS,
      paint: plain,
    });
  for (const usage of [null, makeUsage({ fetchedAtMs: 1000, windows: [] })]) {
    assert.equal(formatEmpty(usage, false), 'Claude: usage unavailable');
    assert.equal(formatEmpty(usage, true), 'Claude: checking…');
  }
});
