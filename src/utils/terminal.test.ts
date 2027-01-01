import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { showUntil } from './terminal';

test('a text that would wrap, and so could not be cleared, is not shown', async t => {
  Object.assign(process.stdout, { isTTY: true, columns: 10 });
  const write = t.mock.method(process.stdout, 'write', () => true);
  const result = await showUntil('Claude: checking…', sleep(100, 5)).catch(() => null);
  const isShown = write.mock.calls.some(call => String(call.arguments[0]).includes('Claude'));
  write.mock.restore();
  assert.equal(isShown, false);
  assert.equal(result, 5);
});
