import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAY_MS, HOUR_MS } from '../utils/date-time';
import { parseAnswer, parseWindows } from './schemas';

const RESET_SECONDS = 1_798_776_436;
const WINDOW = { usedPercent: 41, windowDurationMins: 300, resetsAt: RESET_SECONDS };
const parse = (primary: unknown, secondary: unknown = null) =>
  parseWindows({ rateLimits: { limitId: 'codex', primary, secondary } });

test('both windows are read, and the reset time is in seconds', () => {
  assert.deepEqual(parse(WINDOW, { ...WINDOW, usedPercent: 12, windowDurationMins: 10_080 }), [
    { lengthMs: 5 * HOUR_MS, usedPercent: 41, resetsAtMs: RESET_SECONDS * 1000 },
    { lengthMs: 7 * DAY_MS, usedPercent: 12, resetsAtMs: RESET_SECONDS * 1000 },
  ]);
});

test('a window without a length is left out, one without a reset time is not', () => {
  assert.deepEqual(parse({ ...WINDOW, windowDurationMins: null }), []);
  assert.deepEqual(parse({ usedPercent: 41 }), []);
  assert.deepEqual(parse({ ...WINDOW, windowDurationMins: 0 }), []);
  assert.deepEqual(parse({ ...WINDOW, resetsAt: null }), [
    { lengthMs: 5 * HOUR_MS, usedPercent: 41, resetsAtMs: null },
  ]);
});

test('a null or unreadable window is left out', () => {
  const lengths = parse(null, WINDOW).map(({ lengthMs }) => lengthMs);
  assert.deepEqual(lengths, [5 * HOUR_MS]);
  for (const window of [null, 5, {}, { ...WINDOW, usedPercent: '41' }]) {
    assert.deepEqual(parse(window), []);
  }
});

test('a result without limits has no windows', () => {
  for (const result of [null, 5, {}, { rateLimits: null }]) {
    assert.deepEqual(parseWindows(result), []);
  }
});

test('only an answer is an answer: not a notification, a request or broken text', () => {
  assert.deepEqual(parseAnswer('{"id":2,"result":{}}'), { id: 2, result: {} });
  assert.deepEqual(parseAnswer('{"id":2,"error":{"code":-32600}}'), { id: 2, result: null });
  for (const line of ['{"method":"m"}', '{"id":2,"method":"m"}', 'Warning: 5', '', '[]']) {
    assert.equal(parseAnswer(line), null);
  }
});
