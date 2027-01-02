import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeUsage, NOW_MS } from '../usage/mocks';
import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';
import { GIGABYTE } from '../utils/units';
import { getLastLines, getLiveLines } from './lines';
import type { LiveState } from './types';

const plain: Paint = (_colour, text) => text;
const MACHINE = [
  'CPU: 27% | RAM: 35/48 GB | Disk: 17 GB free',
  'Battery: 100%, plugged in | Awake: always',
];
const CLAUDE = 'Claude: weekly 86% used, 5-hour 77% used';
const TOP_CPU = ['', 'Top CPU', '15%  2.1 cores  31× claude'];
const TOP_RAM = ['', 'Top RAM', '8.7 GB  33× claude'];
const HINT = '♥ Press Enter to close';
const ALL_ROWS = 24;

const makeState = (claudeAgeMs = 0): LiveState => ({
  readings: {
    cpuCount: 14,
    vitals: {
      cpuPercent: 27,
      memory: { usedBytes: 35 * GIGABYTE, totalBytes: 48 * GIGABYTE },
      diskFreeBytes: 17e9,
    },
    power: { battery: { percent: 100, charger: 'plugged in' }, awake: 'always' },
    topCpu: [{ name: 'claude', count: 31, amount: 2.1 }],
    topMemory: [{ name: 'claude', count: 33, amount: 8.7 * GIGABYTE }],
  },
  usages: [
    {
      tool: 'Claude',
      usage: makeUsage({ fetchedAtMs: NOW_MS - claudeAgeMs }),
      isChecking: false,
    },
    { tool: 'Codex', usage: null, isChecking: true },
  ],
});

const draw = (state: LiveState, rows = ALL_ROWS, paint = plain) =>
  getLiveLines({ state, nowMs: NOW_MS, beats: 0, paint, rows });

const close = (state: LiveState, rows = ALL_ROWS) =>
  getLastLines({ state, nowMs: NOW_MS, paint: plain, rows });

const NUMBERS = [...MACHINE, CLAUDE, 'Codex: checking…'];

test('the processes stand under the numbers, and the heart and the hint under both', () => {
  assert.deepEqual(draw(makeState()), [...NUMBERS, ...TOP_CPU, ...TOP_RAM, '', HINT]);
});

test('the heart is red and the hint dim', () => {
  const lines = draw(makeState(), ALL_ROWS, (colour, text) => `<${colour}>${text}</>`);
  assert.equal(lines.at(-1), '<red>♥</> <dim>Press Enter to close</>');
});

test('a low terminal loses Top RAM, then Top CPU, then the empty line, and keeps the hint', () => {
  const state = makeState();
  assert.deepEqual(draw(state, 12), [...NUMBERS, ...TOP_CPU, ...TOP_RAM, '', HINT]);
  assert.deepEqual(draw(state, 11), [...NUMBERS, ...TOP_CPU, '', HINT]);
  assert.deepEqual(draw(state, 9), [...NUMBERS, ...TOP_CPU, '', HINT]);
  assert.deepEqual(draw(state, 8), [...NUMBERS, '', HINT]);
  assert.deepEqual(draw(state, 6), [...NUMBERS, '', HINT]);
  assert.deepEqual(draw(state, 5), [...NUMBERS, HINT]);
  assert.deepEqual(draw(state, 3), [...MACHINE, HINT]);
  assert.deepEqual(draw(state, 1), [HINT]);
});

test('an age appears only over 5 minutes', () => {
  const getClaude = (ageMs: number) => draw(makeState(ageMs))[2];
  assert.equal(getClaude(5 * MINUTE_MS), CLAUDE);
  assert.equal(getClaude(5 * MINUTE_MS + 1), `${CLAUDE} (5 minutes ago)`);
});

test('a line still without numbers is not left behind, nor processes that did not fit', () => {
  assert.deepEqual(close(makeState()), [...MACHINE, CLAUDE, ...TOP_CPU, ...TOP_RAM]);
  assert.deepEqual(close(makeState(), 9), [...MACHINE, CLAUDE, ...TOP_CPU]);
  const readings = { cpuCount: 14, vitals: null, power: null, topCpu: [], topMemory: [] };
  assert.deepEqual(close({ readings, usages: [] }), []);
});
