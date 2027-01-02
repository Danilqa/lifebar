import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Paint } from '../utils/colour';
import { GIGABYTE, MEGABYTE } from '../utils/units';
import { formatTopCpu, formatTopMemory } from './top-lines';

const CPU_COUNT = 14;
const plain: Paint = (_colour, text) => text;

const makeGroup = (name: string, count: number, amount: number) => ({ name, count, amount });

test('the share of the machine, the cores and the names stand in columns', () => {
  const groups = [
    makeGroup('claude', 31, 2.14),
    makeGroup('audiomxd', 1, 0.9),
    makeGroup('configd', 1, 0.06),
  ];
  assert.deepEqual(formatTopCpu(groups, CPU_COUNT, plain), [
    'Top CPU',
    '15%  2.1 cores  31× claude',
    ' 6%  0.9 cores  audiomxd',
    '<1%  0.1 cores  configd',
  ]);
});

test('ten cores and more keep the columns, and a share is never over 100%', () => {
  const groups = [makeGroup('make', 1, 14.2), makeGroup('node', 2, 1)];
  assert.deepEqual(formatTopCpu(groups, CPU_COUNT, plain).slice(1), [
    '100%  14.2 cores  make',
    '  7%   1.0 cores  2× node',
  ]);
});

test('a share has the colour of its load, and the heading is dim', () => {
  const groups = [makeGroup('a', 1, 12), makeGroup('b', 1, 9), makeGroup('c', 1, 1)];
  const tagged: Paint = (colour, text) => `<${colour}>${text}</>`;
  assert.deepEqual(formatTopCpu(groups, CPU_COUNT, tagged), [
    '<dim>Top CPU</>',
    '<red>86%</>  12.0 cores  a',
    '<yellow>64%</>   9.0 cores  b',
    '<green> 7%</>   1.0 cores  c',
  ]);
});

test('memory is in binary GB, and in MB under 1 GB', () => {
  const groups = [
    makeGroup('claude', 33, 12.34 * GIGABYTE),
    makeGroup('node', 52, 1023.7 * MEGABYTE),
    makeGroup('npm', 1, 640 * MEGABYTE),
  ];
  assert.deepEqual(formatTopMemory(groups, plain), [
    'Top RAM',
    '12.3 GB  33× claude',
    ' 1.0 GB  52× node',
    ' 640 MB  npm',
  ]);
});

test('a very long name is cut so that the line has 42 columns', () => {
  const groups = [makeGroup('com.apple.accessibility.mediaaccessibilityd', 128, 12.5)];
  const [, line = ''] = formatTopCpu(groups, CPU_COUNT, plain);
  assert.equal(line, '89%  12.5 cores  128× com.apple.accessibi…');
  assert.equal(line.length, 42);
});

test('processes without a name still have a row that says something', () => {
  assert.deepEqual(formatTopMemory([makeGroup('', 2, GIGABYTE)], plain), [
    'Top RAM',
    '1.0 GB  2× ?',
  ]);
});

test('without groups there is no heading', () => {
  assert.deepEqual(formatTopCpu([], CPU_COUNT, plain), []);
  assert.deepEqual(formatTopMemory([], plain), []);
});
