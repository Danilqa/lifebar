import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';
import { addBeats, drawHeart } from './heartbeat';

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

test('the heart is full in the first half of a beat and empty in the second', () => {
  assert.equal(drawHeart(0, plain), '♥');
  assert.equal(drawHeart(7.4, plain), '♥');
  assert.equal(drawHeart(7.5, plain), '♡');
});

test('the heart is red', () => {
  assert.equal(
    drawHeart(0, (colour, text) => `<${colour}>${text}</>`),
    '<red>♥</>',
  );
});
