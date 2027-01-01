import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MINUTE_MS } from '../utils/date-time';
import { makeSavedUsage, NOW_MS } from './mocks';
import type { SavedUsage } from './types';
import { formatClaudeLine } from './usage-line';

const format = (saved: SavedUsage | null) => formatClaudeLine(saved, NOW_MS, (_, text) => text);

test('new numbers are shown without an age', () => {
  assert.equal(format(makeSavedUsage()), 'Claude: weekly 86% used, 5-hour 77% used');
});

test('old numbers are shown with their age', () => {
  assert.equal(
    format(makeSavedUsage({ fetchedAtMs: NOW_MS - 125 * MINUTE_MS })),
    'Claude: weekly 86% used, 5-hour 77% used (2 hours ago)',
  );
});

test('numbers from the future, saved before the clock was set back, do not pass for new', () => {
  assert.equal(
    format(makeSavedUsage({ fetchedAtMs: NOW_MS + MINUTE_MS })),
    'Claude: weekly 86% used, 5-hour 77% used (age unknown)',
  );
});

test('with no number to show, the line says so', () => {
  assert.equal(format(null), 'Claude: usage unavailable');
  assert.equal(
    format(makeSavedUsage({ fetchedAtMs: 1000, windows: [] })),
    'Claude: usage unavailable',
  );
});
