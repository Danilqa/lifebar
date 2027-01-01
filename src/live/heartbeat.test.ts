import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';
import { addBeats, drawHeartbeat } from './heartbeat';

const plain: Paint = (_colour, text) => text;

test('the heart beats faster when the CPU is busier, up to 90%', () => {
  assert.equal(addBeats(0, MINUTE_MS, 0), 48);
  assert.equal(addBeats(0, MINUTE_MS, 45), 90);
  assert.equal(addBeats(0, MINUTE_MS, 90), 132);
  assert.equal(addBeats(0, MINUTE_MS, 100), 132);
});

test('the time of two frames adds up', () => {
  assert.equal(addBeats(addBeats(0, 500, 90), 500, 90), addBeats(0, 1000, 90));
});

test('a beat fills the heart and sends a pulse along the trace', () => {
  assert.equal(drawHeartbeat(0, plain), '♥ /\\________/\\________/\\__');
  assert.equal(drawHeartbeat(0.1, plain), '♥ _/\\________/\\________/\\_');
  assert.equal(drawHeartbeat(0.9, plain), '♡ \\________/\\________/\\___');
  assert.equal(drawHeartbeat(7, plain), drawHeartbeat(0, plain));
});

test('the heart is red and the trace dim', () => {
  const line = drawHeartbeat(0, (colour, text) => `<${colour}>${text}</>`);
  assert.match(line, /^<red>♥<\/> <dim>[_/\\]{24}<\/>$/);
});
