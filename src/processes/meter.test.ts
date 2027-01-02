import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dropDescendants, makeProcessMeter } from './meter';
import { makeProcess } from './mocks';
import type { Process } from './types';

test('what lifebar started is left out, with everything under it', () => {
  const family = [
    makeProcess({ pid: 30, parentPid: 20 }),
    makeProcess({ pid: 20, parentPid: 10 }),
    makeProcess({ pid: 10, parentPid: 5 }),
    makeProcess({ pid: 40, parentPid: 5 }),
  ];
  assert.deepEqual(
    dropDescendants(family, 10).map(({ pid }) => pid),
    [10, 40],
  );
});

test('a failed sample leaves the last one in place for the next', async () => {
  const samples: (Process[] | null)[] = [
    [makeProcess({ cpuSeconds: 50 })],
    null,
    [makeProcess({ cpuSeconds: 60 })],
  ];
  const meter = makeProcessMeter({
    readProcesses: () => {
      const sample = samples.shift();
      if (!sample) throw new Error('no processes');
      return sample;
    },
    readMemory: () => new Map([[100, 7]]),
  });
  assert.deepEqual(await meter.readTopCpu(), []);
  await assert.rejects(meter.readTopCpu(), /no processes/);
  const [group] = await meter.readTopCpu();
  assert.equal(group?.name, 'node');
  assert.deepEqual(await meter.readTopMemory(), [{ name: 'node', count: 1, amount: 7 }]);
});
