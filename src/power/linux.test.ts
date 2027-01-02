import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { readLinuxBattery } from './linux';

let folder: string;

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-lifebar-'));
});

afterEach(() => fs.rm(folder, { recursive: true, force: true }));

async function writeSupply(name: string, files: Record<string, string>) {
  await fs.mkdir(path.join(folder, name), { recursive: true });
  for (const [file, value] of Object.entries(files))
    await fs.writeFile(path.join(folder, name, file), `${value}\n`);
}

const writeBattery = (status: string, capacity = '64', name = 'BAT0') =>
  writeSupply(name, { type: 'Battery', status, capacity });

test('the charger decides between plugged in and unplugged', async () => {
  await writeBattery('Discharging');
  await writeSupply('AC', { type: 'Mains', online: '0' });
  assert.deepEqual(readLinuxBattery(folder), { percent: 64, charger: 'unplugged' });
  await writeSupply('AC', { type: 'Mains', online: '1' });
  assert.deepEqual(readLinuxBattery(folder), { percent: 64, charger: 'plugged in' });
  await writeBattery('Charging');
  assert.deepEqual(readLinuxBattery(folder), { percent: 64, charger: 'charging' });
});

test('without a listed charger the state of the battery decides', async () => {
  await writeBattery('Discharging');
  assert.equal(readLinuxBattery(folder)?.charger, 'unplugged');
  await writeBattery('Full');
  assert.equal(readLinuxBattery(folder)?.charger, 'plugged in');
});

test('two batteries give their mean', async () => {
  await writeBattery('Discharging', '40');
  await writeBattery('Unknown', '81', 'BAT1');
  assert.deepEqual(readLinuxBattery(folder), { percent: 61, charger: 'unplugged' });
});

test('a machine without a battery has none, and the one of a mouse does not count', async () => {
  assert.equal(readLinuxBattery(path.join(folder, 'missing')), null);
  await writeSupply('AC', { type: 'Mains', online: '1' });
  await writeSupply('hidpp_battery_0', {
    type: 'Battery',
    scope: 'Device',
    status: 'Discharging',
    capacity: '55',
  });
  assert.equal(readLinuxBattery(folder), null);
});
