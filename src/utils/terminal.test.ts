import assert from 'node:assert/strict';
import { test } from 'node:test';
import { showWhile } from './terminal';

test('a text that would wrap, and so could not be cleared, is not shown', async t => {
  Object.assign(process.stdout, { isTTY: true, columns: 10 });
  const write = t.mock.method(process.stdout, 'write', () => true);
  const result = await showWhile('Claude: checking…', () => Promise.resolve(5)).catch(() => null);
  const count = write.mock.callCount();
  write.mock.restore();
  assert.equal(count, 0);
  assert.equal(result, 5);
});
