import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getLoadColour } from './colour';

test('a load is green under 60%, yellow from 60% and red from 85%', () => {
  assert.equal(getLoadColour(0), 'green');
  assert.equal(getLoadColour(59), 'green');
  assert.equal(getLoadColour(60), 'yellow');
  assert.equal(getLoadColour(84), 'yellow');
  assert.equal(getLoadColour(85), 'red');
  assert.equal(getLoadColour(100), 'red');
});
