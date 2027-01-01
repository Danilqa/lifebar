import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cutToWidth } from './ansi';

const RED = '\u001B[31m';
const PLAIN = '\u001B[39m';

test('colours take no width and are still closed in a cut line', () => {
  const line = `CPU: ${RED}100%${PLAIN} now`;
  assert.equal(cutToWidth(line, 13), line);
  assert.equal(cutToWidth(line, 12), `CPU: ${RED}100%${PLAIN} n…`);
  assert.equal(cutToWidth(line, 7), `CPU: ${RED}1${PLAIN}…`);
  assert.equal(cutToWidth(line, 1), `${RED}${PLAIN}…`);
});
