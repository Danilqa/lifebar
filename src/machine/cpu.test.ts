import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getBusyPercent } from './cpu';
import type { CpuTimes } from './cpu';

const makeCpu = (user: number, sys: number, idle: number): CpuTimes => ({
  times: { user, nice: 0, sys, idle, irq: 0 },
});

test('the share of busy time is taken over all cores', () => {
  const before = [makeCpu(100, 50, 1000), makeCpu(200, 80, 2000)];
  const after = [makeCpu(400, 150, 1100), makeCpu(200, 80, 2500)];
  assert.equal(getBusyPercent(before, after), 40);
});

test('time spent on nice and irq work is busy time', () => {
  const before = [{ times: { user: 0, nice: 0, sys: 0, idle: 0, irq: 0 } }];
  const after = [{ times: { user: 0, nice: 30, sys: 0, idle: 50, irq: 20 } }];
  assert.equal(getBusyPercent(before, after), 50);
});

test('two equal samples give 0%', () => {
  const cpus = [makeCpu(100, 50, 1000)];
  assert.equal(getBusyPercent(cpus, cpus), 0);
  assert.equal(getBusyPercent([], []), 0);
});
