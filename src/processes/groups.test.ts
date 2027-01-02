import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTopCpu, getTopMemory } from './groups';
import { makeProcess } from './mocks';
import type { Process } from './types';

const measure = (before: Process[], after: Process[], elapsedMs = 2000) =>
  getTopCpu({ atMs: 1000, processes: before }, { atMs: 1000 + elapsedMs, processes: after });

test('processes with one name are added up, and cores are CPU time by elapsed time', () => {
  const before = [
    makeProcess({ pid: 1, cpuSeconds: 500 }),
    makeProcess({ pid: 2, cpuSeconds: 10 }),
    makeProcess({ pid: 3, name: 'configd', cpuSeconds: 70 }),
  ];
  const after = [
    makeProcess({ pid: 1, cpuSeconds: 502 }),
    makeProcess({ pid: 2, cpuSeconds: 11 }),
    makeProcess({ pid: 3, name: 'configd', cpuSeconds: 74 }),
  ];
  assert.deepEqual(measure(before, after), [
    { name: 'configd', count: 1, amount: 2 },
    { name: 'node', count: 2, amount: 1.5 },
  ]);
});

test('a new process counts from its start, and one that ended counts no more', () => {
  const before = [makeProcess({ pid: 1, cpuSeconds: 9000 })];
  const after = [makeProcess({ pid: 2, cpuSeconds: 1 })];
  assert.deepEqual(measure(before, after), [{ name: 'node', count: 1, amount: 0.5 }]);
});

test('a pid used again gives no negative or huge number', () => {
  const before = [makeProcess({ pid: 1, name: 'old', cpuSeconds: 9000 })];
  const after = [makeProcess({ pid: 1, cpuSeconds: 1 }), makeProcess({ pid: 2, cpuSeconds: 1 })];
  assert.deepEqual(measure(before, after), [{ name: 'node', count: 2, amount: 0.5 }]);
});

test('only three groups are shown, and none that rounds to 0.0 cores', () => {
  const names = ['a', 'b', 'c', 'd'];
  const after = names.map((name, pid) => makeProcess({ pid, name, cpuSeconds: pid + 1 }));
  assert.deepEqual(
    measure([], after).map(({ name }) => name),
    ['d', 'c', 'b'],
  );
  const idle = [
    makeProcess({ pid: 1, name: 'a', cpuSeconds: 0.1 }),
    makeProcess({ pid: 2, cpuSeconds: 0.09 }),
  ];
  assert.deepEqual(
    measure([], idle).map(({ name }) => name),
    ['a'],
  );
});

test('memory is added up by name, without processes that were not measured', () => {
  const processes = [
    makeProcess({ pid: 1 }),
    makeProcess({ pid: 2 }),
    makeProcess({ pid: 3 }),
    makeProcess({ pid: 4, name: 'claude' }),
  ];
  const sizes = new Map([
    [1, 10],
    [2, 20],
    [4, 40],
    [5, 1000],
  ]);
  assert.deepEqual(getTopMemory(processes, sizes), [
    { name: 'claude', count: 1, amount: 40 },
    { name: 'node', count: 2, amount: 30 },
  ]);
});
