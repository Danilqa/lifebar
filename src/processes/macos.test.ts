import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MEGABYTE } from '../utils/units';
import { parseMemory, parseProcesses } from './macos';
import { PS_REPORT, TOP_REPORT } from './mocks';

test('every process has its parent, its name and its CPU time in seconds', () => {
  const processes = parseProcesses(PS_REPORT);
  assert.equal(processes.length, 11);
  assert.deepEqual(processes[3], {
    pid: 562,
    parentPid: 1,
    name: 'audiomxd',
    cpuSeconds: 349 * 60 + 53.18,
  });
  assert.deepEqual(
    processes.map(({ name }) => name),
    [
      'launchd',
      'endpointsecurityd',
      'Core',
      'audiomxd',
      'Google Chrome',
      'Google Chrome',
      'zsh',
      'npm',
      'node',
      'claude',
      'claude',
    ],
  );
});

test('a CPU time with hours or a decimal comma is read too', () => {
  const [hours, comma] = parseProcesses('1 0 2:03:04.50 a\n2 0 0:07,25 b\n');
  assert.equal(hours?.cpuSeconds, 2 * 3600 + 3 * 60 + 4.5);
  assert.equal(comma?.cpuSeconds, 7.25);
});

test('the marks of top do not change the numbers, and its summary is not a process', () => {
  const sizes = parseMemory(TOP_REPORT);
  assert.equal(sizes.size, 10);
  assert.equal(sizes.get(14975), 672 * MEGABYTE);
  assert.equal(sizes.get(13808), 131 * MEGABYTE);
  assert.equal(sizes.get(13806), 46 * MEGABYTE);
  assert.equal(sizes.get(11130), 3984 * 1024);
  assert.equal(sizes.get(0), 0);
  assert.equal(parseMemory('7  12G\n').get(7), 12 * 1024 * MEGABYTE);
});

test('an empty report is an error, not a machine without processes', () => {
  assert.throws(() => parseProcesses(''), /ps printed no processes/);
  assert.throws(() => parseMemory('PID    MEM  \n'), /top printed no processes/);
});
