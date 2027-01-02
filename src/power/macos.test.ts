import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAwake, parseBattery } from './macos';
import { makeBatteryReport, makeSettingsReport, NO_BATTERY_REPORT } from './mocks';

test('on the charger the battery is charging or plugged in', () => {
  const getCharger = (state: string) => parseBattery(makeBatteryReport(state))?.charger;
  assert.deepEqual(parseBattery(makeBatteryReport()), { percent: 100, charger: 'plugged in' });
  assert.equal(getCharger('61%; charging; 1:12'), 'charging');
  assert.equal(getCharger('99%; finishing charge; 0:05'), 'charging');
  assert.equal(getCharger('80%; AC attached; not charging'), 'plugged in');
});

test('without the charger the battery is unplugged', () => {
  const report = makeBatteryReport('57%; discharging; 4:31', 'Battery Power');
  assert.deepEqual(parseBattery(report), { percent: 57, charger: 'unplugged' });
  const estimating = makeBatteryReport('57%; discharging; (no estimate)', 'Battery Power');
  assert.deepEqual(parseBattery(estimating), { percent: 57, charger: 'unplugged' });
});

test('a desktop Mac has no battery, and the one of a power supply does not count', () => {
  const supply = ' -Back-UPS 700 (id=1)\t100%; charging present: true\n';
  assert.equal(parseBattery(NO_BATTERY_REPORT), null);
  assert.equal(parseBattery(NO_BATTERY_REPORT + supply), null);
});

test('with sleep disabled the Mac is always awake', () => {
  assert.equal(parseAwake(makeSettingsReport()), 'always');
});

test('otherwise it is awake while somebody other than macOS prevents sleep', () => {
  for (const disabled of [' SleepDisabled\t\t0\n', '']) {
    const getAwake = (holders: string) => parseAwake(makeSettingsReport(disabled, holders));
    assert.equal(
      getAwake('sleep prevented by caffeinate, powerd, caffeinate'),
      'while caffeinate runs',
    );
    assert.equal(
      getAwake('sleep prevented by powerd, zoom.us, caffeinate'),
      'while zoom.us, caffeinate run',
    );
    assert.equal(getAwake('sleep prevented by powerd'), 'no');
    assert.equal(getAwake(''), 'no');
  }
});

test('the name of a holder may have brackets, and cannot control the terminal', () => {
  const getAwake = (names: string) =>
    parseAwake(makeSettingsReport('', `sleep prevented by ${names}`));
  assert.equal(
    getAwake('Teams (work or school), powerd, zoom.us'),
    'while Teams (work or school), zoom.us run',
  );
  assert.equal(getAwake('a\u001B[2J\u001B]0;b\u0007\nc, powerd'), 'while a[2J]0;bc runs');
});
