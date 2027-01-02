import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cutToWidth, getWidth } from './ansi';

const RED = '\u001B[31m';
const PLAIN = '\u001B[39m';

test('colours take no width and are still closed in a cut line', () => {
  const line = `CPU: ${RED}100%${PLAIN} now`;
  assert.equal(cutToWidth(line, 13), line);
  assert.equal(cutToWidth(line, 12), `CPU: ${RED}100%${PLAIN} n…`);
  assert.equal(cutToWidth(line, 7), `CPU: ${RED}1${PLAIN}…`);
  assert.equal(cutToWidth(line, 1), `${RED}${PLAIN}…`);
});

test('wide characters take two columns, accents none, and none of them is cut in half', () => {
  assert.equal(getWidth('名前 🐝 é'.normalize('NFD')), 9);
  assert.equal(cutToWidth('名前名前', 8), '名前名前');
  assert.equal(cutToWidth('名前名前', 7), '名前名…');
  assert.equal(cutToWidth('名前名前a', 6), '名前…');
  assert.equal(cutToWidth(`${RED}🐝🐝${PLAIN}ab`, 4), `${RED}🐝${PLAIN}…`);
});
