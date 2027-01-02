import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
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

const readLooks = async (t: TestContext, looks: Process[][]) => {
  let seconds = 0;
  t.mock.method(performance, 'now', () => seconds * 1000);
  const meter = makeProcessMeter({
    readProcesses: () => looks[seconds++] ?? [],
    readMemory: () => new Map(),
  });
  const tops = [];
  while (seconds < looks.length) tops.push(await meter.readTopCpu());
  return tops;
};

test('the CPU is the mean of the last three steps, so that a short peak moves no rows', async t => {
  const tops = await readLooks(
    t,
    [0, 3, 3, 3, 3].map(cpuSeconds => [makeProcess({ cpuSeconds })]),
  );
  assert.deepEqual(
    tops.map(([group]) => group?.amount),
    [undefined, 3, 1.5, 1, undefined],
  );
});

test('a process that lifebar started and left behind counts from the last look, not its start', async t => {
  const [, top] = await readLooks(t, [
    [makeProcess({ parentPid: process.pid, cpuSeconds: 50 })],
    [makeProcess({ parentPid: 1, cpuSeconds: 51 })],
  ]);
  assert.deepEqual(top, [{ name: 'node', count: 1, amount: 1 }]);
});
