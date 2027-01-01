import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import type { Vitals } from './types';
import { formatVitalsLine } from './vitals-line';

const plain: Paint = (_colour, text) => text;
const tagged: Paint = (colour, text) => `<${colour}>${text}</>`;

const makeVitals = (vitals: Partial<Vitals> = {}): Vitals => ({
  cpuPercent: 83.2,
  memory: { usedBytes: 37.3 * 1024 ** 3, totalBytes: 48 * 1024 ** 3 },
  diskFreeBytes: 12.4e9,
  ...vitals,
});

test('the line has whole numbers, binary GB for memory and decimal GB for the disk', () => {
  assert.equal(
    formatVitalsLine(makeVitals(), plain),
    'CPU: 83% | RAM: 37/48 GB | Disk: 12 GB free',
  );
});

test('only the values are coloured', () => {
  assert.equal(
    formatVitalsLine(makeVitals(), tagged),
    'CPU: <yellow>83%</> | RAM: <yellow>37/48 GB</> | Disk: <red>12 GB</> free',
  );
});

test('the disk is yellow under 50 GB and red under 20 GB', () => {
  const getDisk = (gb: number) =>
    formatVitalsLine(makeVitals({ diskFreeBytes: gb * 1e9 }), tagged).split('Disk: ')[1];
  assert.equal(getDisk(50), '<green>50 GB</> free');
  assert.equal(getDisk(49), '<yellow>49 GB</> free');
  assert.equal(getDisk(20), '<yellow>20 GB</> free');
  assert.equal(getDisk(19), '<red>19 GB</> free');
});
