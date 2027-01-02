import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import { formatPowerLine } from './power-line';
import type { Charger } from './types';

const plain: Paint = (_colour, text) => text;
const tagged: Paint = (colour, text) => `<${colour}>${text}</>`;

test('the line has the battery and what keeps the machine awake', () => {
  const battery = { percent: 100, charger: 'plugged in' } as const;
  const line = formatPowerLine({ battery, awake: 'always' }, plain);
  assert.equal(line, 'Battery: 100%, plugged in | Awake: always');
  assert.equal(formatPowerLine({ battery, awake: null }, plain), 'Battery: 100%, plugged in');
  assert.equal(formatPowerLine({ battery: null, awake: 'no' }, plain), 'Awake: no');
  assert.equal(formatPowerLine({ battery: null, awake: null }, plain), null);
});

test('an unplugged battery is yellow under 40% and red under 20%', () => {
  const getBattery = (percent: number, charger: Charger) =>
    formatPowerLine({ battery: { percent, charger }, awake: null }, tagged);
  assert.equal(getBattery(40, 'unplugged'), 'Battery: <green>40%</>, unplugged');
  assert.equal(getBattery(39, 'unplugged'), 'Battery: <yellow>39%</>, unplugged');
  assert.equal(getBattery(20, 'unplugged'), 'Battery: <yellow>20%</>, unplugged');
  assert.equal(getBattery(19, 'unplugged'), 'Battery: <red>19%</>, unplugged');
  assert.equal(getBattery(5, 'charging'), 'Battery: <green>5%</>, charging');
});

test('only "always" is coloured', () => {
  const getAwake = (awake: string) => formatPowerLine({ battery: null, awake }, tagged);
  assert.equal(getAwake('always'), 'Awake: <green>always</>');
  assert.equal(getAwake('while caffeinate runs'), 'Awake: while caffeinate runs');
  assert.equal(getAwake('no'), 'Awake: no');
});
